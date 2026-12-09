//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_decide_excuse_dto.g.dart';

/// TertiaryDecideExcuseDto
///
/// Properties:
/// * [intentId]
/// * [outcome]
/// * [denominatorEffect] - A denominator effect of the approved policy
/// * [baseVersion] - Current decision version (0 when undecided)
/// * [reason]
@BuiltValue()
abstract class TertiaryDecideExcuseDto
    implements Built<TertiaryDecideExcuseDto, TertiaryDecideExcuseDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'outcome')
  TertiaryDecideExcuseDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  APPROVED,  REJECTED,  };

  /// A denominator effect of the approved policy
  @BuiltValueField(wireName: r'denominator_effect')
  String? get denominatorEffect;

  /// Current decision version (0 when undecided)
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  TertiaryDecideExcuseDto._();

  factory TertiaryDecideExcuseDto([
    void updates(TertiaryDecideExcuseDtoBuilder b),
  ]) = _$TertiaryDecideExcuseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryDecideExcuseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryDecideExcuseDto> get serializer =>
      _$TertiaryDecideExcuseDtoSerializer();
}

class _$TertiaryDecideExcuseDtoSerializer
    implements PrimitiveSerializer<TertiaryDecideExcuseDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryDecideExcuseDto,
    _$TertiaryDecideExcuseDto,
  ];

  @override
  final String wireName = r'TertiaryDecideExcuseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryDecideExcuseDto object, {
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
      specifiedType: const FullType(TertiaryDecideExcuseDtoOutcomeEnum),
    );
    if (object.denominatorEffect != null) {
      yield r'denominator_effect';
      yield serializers.serialize(
        object.denominatorEffect,
        specifiedType: const FullType(String),
      );
    }
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryDecideExcuseDto object, {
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
    required TertiaryDecideExcuseDtoBuilder result,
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
                      TertiaryDecideExcuseDtoOutcomeEnum,
                    ),
                  )
                  as TertiaryDecideExcuseDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'denominator_effect':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.denominatorEffect = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryDecideExcuseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryDecideExcuseDtoBuilder();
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

class TertiaryDecideExcuseDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'APPROVED')
  static const TertiaryDecideExcuseDtoOutcomeEnum APPROVED =
      _$tertiaryDecideExcuseDtoOutcomeEnum_APPROVED;
  @BuiltValueEnumConst(wireName: r'REJECTED')
  static const TertiaryDecideExcuseDtoOutcomeEnum REJECTED =
      _$tertiaryDecideExcuseDtoOutcomeEnum_REJECTED;

  static Serializer<TertiaryDecideExcuseDtoOutcomeEnum> get serializer =>
      _$tertiaryDecideExcuseDtoOutcomeEnumSerializer;

  const TertiaryDecideExcuseDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<TertiaryDecideExcuseDtoOutcomeEnum> get values =>
      _$tertiaryDecideExcuseDtoOutcomeEnumValues;
  static TertiaryDecideExcuseDtoOutcomeEnum valueOf(String name) =>
      _$tertiaryDecideExcuseDtoOutcomeEnumValueOf(name);
}
