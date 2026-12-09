//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_restoration_recorded_view.g.dart';

/// ConductRestorationRecordedView
///
/// Properties:
/// * [id]
/// * [recordedAt]
@BuiltValue()
abstract class ConductRestorationRecordedView
    implements
        Built<
          ConductRestorationRecordedView,
          ConductRestorationRecordedViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  ConductRestorationRecordedView._();

  factory ConductRestorationRecordedView([
    void updates(ConductRestorationRecordedViewBuilder b),
  ]) = _$ConductRestorationRecordedView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductRestorationRecordedViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductRestorationRecordedView> get serializer =>
      _$ConductRestorationRecordedViewSerializer();
}

class _$ConductRestorationRecordedViewSerializer
    implements PrimitiveSerializer<ConductRestorationRecordedView> {
  @override
  final Iterable<Type> types = const [
    ConductRestorationRecordedView,
    _$ConductRestorationRecordedView,
  ];

  @override
  final String wireName = r'ConductRestorationRecordedView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductRestorationRecordedView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'recorded_at';
    yield serializers.serialize(
      object.recordedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductRestorationRecordedView object, {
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
    required ConductRestorationRecordedViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'recorded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.recordedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductRestorationRecordedView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductRestorationRecordedViewBuilder();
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
