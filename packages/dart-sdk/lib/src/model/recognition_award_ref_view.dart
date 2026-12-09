//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recognition_award_ref_view.g.dart';

/// RecognitionAwardRefView
///
/// Properties:
/// * [awardId]
/// * [version]
@BuiltValue()
abstract class RecognitionAwardRefView
    implements Built<RecognitionAwardRefView, RecognitionAwardRefViewBuilder> {
  @BuiltValueField(wireName: r'awardId')
  String get awardId;

  @BuiltValueField(wireName: r'version')
  int get version;

  RecognitionAwardRefView._();

  factory RecognitionAwardRefView([
    void updates(RecognitionAwardRefViewBuilder b),
  ]) = _$RecognitionAwardRefView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecognitionAwardRefViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecognitionAwardRefView> get serializer =>
      _$RecognitionAwardRefViewSerializer();
}

class _$RecognitionAwardRefViewSerializer
    implements PrimitiveSerializer<RecognitionAwardRefView> {
  @override
  final Iterable<Type> types = const [
    RecognitionAwardRefView,
    _$RecognitionAwardRefView,
  ];

  @override
  final String wireName = r'RecognitionAwardRefView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecognitionAwardRefView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'awardId';
    yield serializers.serialize(
      object.awardId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecognitionAwardRefView object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required RecognitionAwardRefViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'awardId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.awardId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecognitionAwardRefView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecognitionAwardRefViewBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
