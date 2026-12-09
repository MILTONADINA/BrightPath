//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_appeal_view_dto.g.dart';

/// TertiaryAppealViewDto
///
/// Properties:
/// * [id]
/// * [targetKind]
/// * [targetId]
/// * [learnerId]
/// * [status]
/// * [baseVersion]
/// * [outcome]
/// * [outcomeVersion]
@BuiltValue()
abstract class TertiaryAppealViewDto
    implements Built<TertiaryAppealViewDto, TertiaryAppealViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'target_kind')
  TertiaryAppealViewDtoTargetKindEnum get targetKind;
  // enum targetKindEnum {  ELIGIBILITY_DECISION,  EXCUSE_DECISION,  EXCEPTION_DECISION,  NOTICE,  };

  @BuiltValueField(wireName: r'target_id')
  String get targetId;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'status')
  TertiaryAppealViewDtoStatusEnum get status;
  // enum statusEnum {  OPEN,  DECIDED,  };

  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'outcome')
  TertiaryAppealViewDtoOutcomeEnum? get outcome;
  // enum outcomeEnum {  UPHELD,  NOT_UPHELD,  };

  @BuiltValueField(wireName: r'outcome_version')
  num get outcomeVersion;

  TertiaryAppealViewDto._();

  factory TertiaryAppealViewDto([
    void updates(TertiaryAppealViewDtoBuilder b),
  ]) = _$TertiaryAppealViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAppealViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAppealViewDto> get serializer =>
      _$TertiaryAppealViewDtoSerializer();
}

class _$TertiaryAppealViewDtoSerializer
    implements PrimitiveSerializer<TertiaryAppealViewDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAppealViewDto,
    _$TertiaryAppealViewDto,
  ];

  @override
  final String wireName = r'TertiaryAppealViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAppealViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'target_kind';
    yield serializers.serialize(
      object.targetKind,
      specifiedType: const FullType(TertiaryAppealViewDtoTargetKindEnum),
    );
    yield r'target_id';
    yield serializers.serialize(
      object.targetId,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(TertiaryAppealViewDtoStatusEnum),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'outcome';
    yield object.outcome == null
        ? null
        : serializers.serialize(
            object.outcome,
            specifiedType: const FullType.nullable(
              TertiaryAppealViewDtoOutcomeEnum,
            ),
          );
    yield r'outcome_version';
    yield serializers.serialize(
      object.outcomeVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAppealViewDto object, {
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
    required TertiaryAppealViewDtoBuilder result,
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
        case r'target_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryAppealViewDtoTargetKindEnum,
                    ),
                  )
                  as TertiaryAppealViewDtoTargetKindEnum;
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
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryAppealViewDtoStatusEnum,
                    ),
                  )
                  as TertiaryAppealViewDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      TertiaryAppealViewDtoOutcomeEnum,
                    ),
                  )
                  as TertiaryAppealViewDtoOutcomeEnum?;
          if (valueDes == null) continue;
          result.outcome = valueDes;
          break;
        case r'outcome_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.outcomeVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAppealViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAppealViewDtoBuilder();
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

class TertiaryAppealViewDtoTargetKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ELIGIBILITY_DECISION')
  static const TertiaryAppealViewDtoTargetKindEnum ELIGIBILITY_DECISION =
      _$tertiaryAppealViewDtoTargetKindEnum_ELIGIBILITY_DECISION;
  @BuiltValueEnumConst(wireName: r'EXCUSE_DECISION')
  static const TertiaryAppealViewDtoTargetKindEnum EXCUSE_DECISION =
      _$tertiaryAppealViewDtoTargetKindEnum_EXCUSE_DECISION;
  @BuiltValueEnumConst(wireName: r'EXCEPTION_DECISION')
  static const TertiaryAppealViewDtoTargetKindEnum EXCEPTION_DECISION =
      _$tertiaryAppealViewDtoTargetKindEnum_EXCEPTION_DECISION;
  @BuiltValueEnumConst(wireName: r'NOTICE')
  static const TertiaryAppealViewDtoTargetKindEnum NOTICE =
      _$tertiaryAppealViewDtoTargetKindEnum_NOTICE;

  static Serializer<TertiaryAppealViewDtoTargetKindEnum> get serializer =>
      _$tertiaryAppealViewDtoTargetKindEnumSerializer;

  const TertiaryAppealViewDtoTargetKindEnum._(String name) : super(name);

  static BuiltSet<TertiaryAppealViewDtoTargetKindEnum> get values =>
      _$tertiaryAppealViewDtoTargetKindEnumValues;
  static TertiaryAppealViewDtoTargetKindEnum valueOf(String name) =>
      _$tertiaryAppealViewDtoTargetKindEnumValueOf(name);
}

class TertiaryAppealViewDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'OPEN')
  static const TertiaryAppealViewDtoStatusEnum OPEN =
      _$tertiaryAppealViewDtoStatusEnum_OPEN;
  @BuiltValueEnumConst(wireName: r'DECIDED')
  static const TertiaryAppealViewDtoStatusEnum DECIDED =
      _$tertiaryAppealViewDtoStatusEnum_DECIDED;

  static Serializer<TertiaryAppealViewDtoStatusEnum> get serializer =>
      _$tertiaryAppealViewDtoStatusEnumSerializer;

  const TertiaryAppealViewDtoStatusEnum._(String name) : super(name);

  static BuiltSet<TertiaryAppealViewDtoStatusEnum> get values =>
      _$tertiaryAppealViewDtoStatusEnumValues;
  static TertiaryAppealViewDtoStatusEnum valueOf(String name) =>
      _$tertiaryAppealViewDtoStatusEnumValueOf(name);
}

class TertiaryAppealViewDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'UPHELD')
  static const TertiaryAppealViewDtoOutcomeEnum UPHELD =
      _$tertiaryAppealViewDtoOutcomeEnum_UPHELD;
  @BuiltValueEnumConst(wireName: r'NOT_UPHELD')
  static const TertiaryAppealViewDtoOutcomeEnum NOT_UPHELD =
      _$tertiaryAppealViewDtoOutcomeEnum_NOT_UPHELD;

  static Serializer<TertiaryAppealViewDtoOutcomeEnum> get serializer =>
      _$tertiaryAppealViewDtoOutcomeEnumSerializer;

  const TertiaryAppealViewDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<TertiaryAppealViewDtoOutcomeEnum> get values =>
      _$tertiaryAppealViewDtoOutcomeEnumValues;
  static TertiaryAppealViewDtoOutcomeEnum valueOf(String name) =>
      _$tertiaryAppealViewDtoOutcomeEnumValueOf(name);
}
