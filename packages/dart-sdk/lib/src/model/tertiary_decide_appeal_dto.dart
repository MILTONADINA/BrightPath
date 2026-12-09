//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_decide_appeal_dto.g.dart';

/// TertiaryDecideAppealDto
///
/// Properties:
/// * [intentId]
/// * [outcome]
/// * [baseVersion] - Current outcome version of the appeal (0 when none)
/// * [reasons]
@BuiltValue()
abstract class TertiaryDecideAppealDto
    implements Built<TertiaryDecideAppealDto, TertiaryDecideAppealDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'outcome')
  TertiaryDecideAppealDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  UPHELD,  NOT_UPHELD,  };

  /// Current outcome version of the appeal (0 when none)
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'reasons')
  String get reasons;

  TertiaryDecideAppealDto._();

  factory TertiaryDecideAppealDto([
    void updates(TertiaryDecideAppealDtoBuilder b),
  ]) = _$TertiaryDecideAppealDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryDecideAppealDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryDecideAppealDto> get serializer =>
      _$TertiaryDecideAppealDtoSerializer();
}

class _$TertiaryDecideAppealDtoSerializer
    implements PrimitiveSerializer<TertiaryDecideAppealDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryDecideAppealDto,
    _$TertiaryDecideAppealDto,
  ];

  @override
  final String wireName = r'TertiaryDecideAppealDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryDecideAppealDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(TertiaryDecideAppealDtoOutcomeEnum),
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
    TertiaryDecideAppealDto object, {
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
    required TertiaryDecideAppealDtoBuilder result,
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
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryDecideAppealDtoOutcomeEnum,
                    ),
                  )
                  as TertiaryDecideAppealDtoOutcomeEnum;
          result.outcome = valueDes;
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
  TertiaryDecideAppealDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryDecideAppealDtoBuilder();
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

class TertiaryDecideAppealDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'UPHELD')
  static const TertiaryDecideAppealDtoOutcomeEnum UPHELD =
      _$tertiaryDecideAppealDtoOutcomeEnum_UPHELD;
  @BuiltValueEnumConst(wireName: r'NOT_UPHELD')
  static const TertiaryDecideAppealDtoOutcomeEnum NOT_UPHELD =
      _$tertiaryDecideAppealDtoOutcomeEnum_NOT_UPHELD;

  static Serializer<TertiaryDecideAppealDtoOutcomeEnum> get serializer =>
      _$tertiaryDecideAppealDtoOutcomeEnumSerializer;

  const TertiaryDecideAppealDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<TertiaryDecideAppealDtoOutcomeEnum> get values =>
      _$tertiaryDecideAppealDtoOutcomeEnumValues;
  static TertiaryDecideAppealDtoOutcomeEnum valueOf(String name) =>
      _$tertiaryDecideAppealDtoOutcomeEnumValueOf(name);
}
