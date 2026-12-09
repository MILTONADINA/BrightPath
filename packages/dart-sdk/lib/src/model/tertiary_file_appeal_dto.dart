//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_file_appeal_dto.g.dart';

/// TertiaryFileAppealDto
///
/// Properties:
/// * [intentId]
/// * [targetKind]
/// * [targetId]
/// * [baseVersion] - Version of the target the appeal is against
/// * [reasons]
@BuiltValue()
abstract class TertiaryFileAppealDto
    implements Built<TertiaryFileAppealDto, TertiaryFileAppealDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'target_kind')
  TertiaryFileAppealDtoTargetKindEnum get targetKind;
  // enum targetKindEnum {  ELIGIBILITY_DECISION,  EXCUSE_DECISION,  EXCEPTION_DECISION,  NOTICE,  };

  @BuiltValueField(wireName: r'target_id')
  String get targetId;

  /// Version of the target the appeal is against
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'reasons')
  String get reasons;

  TertiaryFileAppealDto._();

  factory TertiaryFileAppealDto([
    void updates(TertiaryFileAppealDtoBuilder b),
  ]) = _$TertiaryFileAppealDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryFileAppealDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryFileAppealDto> get serializer =>
      _$TertiaryFileAppealDtoSerializer();
}

class _$TertiaryFileAppealDtoSerializer
    implements PrimitiveSerializer<TertiaryFileAppealDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryFileAppealDto,
    _$TertiaryFileAppealDto,
  ];

  @override
  final String wireName = r'TertiaryFileAppealDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryFileAppealDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'target_kind';
    yield serializers.serialize(
      object.targetKind,
      specifiedType: const FullType(TertiaryFileAppealDtoTargetKindEnum),
    );
    yield r'target_id';
    yield serializers.serialize(
      object.targetId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryFileAppealDto object, {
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
    required TertiaryFileAppealDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'target_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryFileAppealDtoTargetKindEnum,
                    ),
                  )
                  as TertiaryFileAppealDtoTargetKindEnum;
          result.targetKind = valueDes;
          break;
        case r'target_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.targetId = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'reasons':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasons = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryFileAppealDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryFileAppealDtoBuilder();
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

class TertiaryFileAppealDtoTargetKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ELIGIBILITY_DECISION')
  static const TertiaryFileAppealDtoTargetKindEnum ELIGIBILITY_DECISION =
      _$tertiaryFileAppealDtoTargetKindEnum_ELIGIBILITY_DECISION;
  @BuiltValueEnumConst(wireName: r'EXCUSE_DECISION')
  static const TertiaryFileAppealDtoTargetKindEnum EXCUSE_DECISION =
      _$tertiaryFileAppealDtoTargetKindEnum_EXCUSE_DECISION;
  @BuiltValueEnumConst(wireName: r'EXCEPTION_DECISION')
  static const TertiaryFileAppealDtoTargetKindEnum EXCEPTION_DECISION =
      _$tertiaryFileAppealDtoTargetKindEnum_EXCEPTION_DECISION;
  @BuiltValueEnumConst(wireName: r'NOTICE')
  static const TertiaryFileAppealDtoTargetKindEnum NOTICE =
      _$tertiaryFileAppealDtoTargetKindEnum_NOTICE;

  static Serializer<TertiaryFileAppealDtoTargetKindEnum> get serializer =>
      _$tertiaryFileAppealDtoTargetKindEnumSerializer;

  const TertiaryFileAppealDtoTargetKindEnum._(String name) : super(name);

  static BuiltSet<TertiaryFileAppealDtoTargetKindEnum> get values =>
      _$tertiaryFileAppealDtoTargetKindEnumValues;
  static TertiaryFileAppealDtoTargetKindEnum valueOf(String name) =>
      _$tertiaryFileAppealDtoTargetKindEnumValueOf(name);
}
