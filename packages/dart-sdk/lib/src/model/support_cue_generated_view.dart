//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'support_cue_generated_view.g.dart';

/// SupportCueGeneratedView
///
/// Properties:
/// * [cueId]
/// * [state]
@BuiltValue()
abstract class SupportCueGeneratedView
    implements Built<SupportCueGeneratedView, SupportCueGeneratedViewBuilder> {
  @BuiltValueField(wireName: r'cueId')
  String get cueId;

  @BuiltValueField(wireName: r'state')
  SupportCueGeneratedViewStateEnum get state;
  // enum stateEnum {  SUGGESTED,  };

  SupportCueGeneratedView._();

  factory SupportCueGeneratedView([
    void updates(SupportCueGeneratedViewBuilder b),
  ]) = _$SupportCueGeneratedView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SupportCueGeneratedViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SupportCueGeneratedView> get serializer =>
      _$SupportCueGeneratedViewSerializer();
}

class _$SupportCueGeneratedViewSerializer
    implements PrimitiveSerializer<SupportCueGeneratedView> {
  @override
  final Iterable<Type> types = const [
    SupportCueGeneratedView,
    _$SupportCueGeneratedView,
  ];

  @override
  final String wireName = r'SupportCueGeneratedView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SupportCueGeneratedView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'cueId';
    yield serializers.serialize(
      object.cueId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(SupportCueGeneratedViewStateEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SupportCueGeneratedView object, {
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
    required SupportCueGeneratedViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'cueId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cueId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SupportCueGeneratedViewStateEnum,
                    ),
                  )
                  as SupportCueGeneratedViewStateEnum;
          result.state = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SupportCueGeneratedView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SupportCueGeneratedViewBuilder();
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

class SupportCueGeneratedViewStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SUGGESTED')
  static const SupportCueGeneratedViewStateEnum SUGGESTED =
      _$supportCueGeneratedViewStateEnum_SUGGESTED;

  static Serializer<SupportCueGeneratedViewStateEnum> get serializer =>
      _$supportCueGeneratedViewStateEnumSerializer;

  const SupportCueGeneratedViewStateEnum._(String name) : super(name);

  static BuiltSet<SupportCueGeneratedViewStateEnum> get values =>
      _$supportCueGeneratedViewStateEnumValues;
  static SupportCueGeneratedViewStateEnum valueOf(String name) =>
      _$supportCueGeneratedViewStateEnumValueOf(name);
}
