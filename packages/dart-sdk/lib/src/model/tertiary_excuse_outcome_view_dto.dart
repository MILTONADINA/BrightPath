//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_excuse_outcome_view_dto.g.dart';

/// TertiaryExcuseOutcomeViewDto
///
/// Properties:
/// * [id]
/// * [sessionId]
/// * [learnerId]
/// * [outcome]
/// * [denominatorEffect]
/// * [decisionVersion]
@BuiltValue()
abstract class TertiaryExcuseOutcomeViewDto
    implements
        Built<
          TertiaryExcuseOutcomeViewDto,
          TertiaryExcuseOutcomeViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'session_id')
  String get sessionId;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'outcome')
  TertiaryExcuseOutcomeViewDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  REQUESTED,  APPROVED,  REJECTED,  };

  @BuiltValueField(wireName: r'denominator_effect')
  String? get denominatorEffect;

  @BuiltValueField(wireName: r'decision_version')
  num get decisionVersion;

  TertiaryExcuseOutcomeViewDto._();

  factory TertiaryExcuseOutcomeViewDto([
    void updates(TertiaryExcuseOutcomeViewDtoBuilder b),
  ]) = _$TertiaryExcuseOutcomeViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryExcuseOutcomeViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryExcuseOutcomeViewDto> get serializer =>
      _$TertiaryExcuseOutcomeViewDtoSerializer();
}

class _$TertiaryExcuseOutcomeViewDtoSerializer
    implements PrimitiveSerializer<TertiaryExcuseOutcomeViewDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryExcuseOutcomeViewDto,
    _$TertiaryExcuseOutcomeViewDto,
  ];

  @override
  final String wireName = r'TertiaryExcuseOutcomeViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryExcuseOutcomeViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'session_id';
    yield serializers.serialize(
      object.sessionId,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(TertiaryExcuseOutcomeViewDtoOutcomeEnum),
    );
    yield r'denominator_effect';
    yield object.denominatorEffect == null
        ? null
        : serializers.serialize(
            object.denominatorEffect,
            specifiedType: const FullType.nullable(String),
          );
    yield r'decision_version';
    yield serializers.serialize(
      object.decisionVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryExcuseOutcomeViewDto object, {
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
    required TertiaryExcuseOutcomeViewDtoBuilder result,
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
        case r'session_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sessionId = valueDes;
          break;
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryExcuseOutcomeViewDtoOutcomeEnum,
                    ),
                  )
                  as TertiaryExcuseOutcomeViewDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'denominator_effect':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.denominatorEffect = valueDes;
          break;
        case r'decision_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.decisionVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryExcuseOutcomeViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryExcuseOutcomeViewDtoBuilder();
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

class TertiaryExcuseOutcomeViewDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'REQUESTED')
  static const TertiaryExcuseOutcomeViewDtoOutcomeEnum REQUESTED =
      _$tertiaryExcuseOutcomeViewDtoOutcomeEnum_REQUESTED;
  @BuiltValueEnumConst(wireName: r'APPROVED')
  static const TertiaryExcuseOutcomeViewDtoOutcomeEnum APPROVED =
      _$tertiaryExcuseOutcomeViewDtoOutcomeEnum_APPROVED;
  @BuiltValueEnumConst(wireName: r'REJECTED')
  static const TertiaryExcuseOutcomeViewDtoOutcomeEnum REJECTED =
      _$tertiaryExcuseOutcomeViewDtoOutcomeEnum_REJECTED;

  static Serializer<TertiaryExcuseOutcomeViewDtoOutcomeEnum> get serializer =>
      _$tertiaryExcuseOutcomeViewDtoOutcomeEnumSerializer;

  const TertiaryExcuseOutcomeViewDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<TertiaryExcuseOutcomeViewDtoOutcomeEnum> get values =>
      _$tertiaryExcuseOutcomeViewDtoOutcomeEnumValues;
  static TertiaryExcuseOutcomeViewDtoOutcomeEnum valueOf(String name) =>
      _$tertiaryExcuseOutcomeViewDtoOutcomeEnumValueOf(name);
}
