//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_excuse_evidence_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_excuse_evidence_view_dto.g.dart';

/// TertiaryExcuseEvidenceViewDto
///
/// Properties:
/// * [id]
/// * [sessionId]
/// * [learnerId]
/// * [outcome]
/// * [denominatorEffect]
/// * [decisionVersion]
/// * [evidence]
@BuiltValue()
abstract class TertiaryExcuseEvidenceViewDto
    implements
        Built<
          TertiaryExcuseEvidenceViewDto,
          TertiaryExcuseEvidenceViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'session_id')
  String get sessionId;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'outcome')
  TertiaryExcuseEvidenceViewDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  REQUESTED,  APPROVED,  REJECTED,  };

  @BuiltValueField(wireName: r'denominator_effect')
  String? get denominatorEffect;

  @BuiltValueField(wireName: r'decision_version')
  num get decisionVersion;

  @BuiltValueField(wireName: r'evidence')
  BuiltList<TertiaryExcuseEvidenceItemDto> get evidence;

  TertiaryExcuseEvidenceViewDto._();

  factory TertiaryExcuseEvidenceViewDto([
    void updates(TertiaryExcuseEvidenceViewDtoBuilder b),
  ]) = _$TertiaryExcuseEvidenceViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryExcuseEvidenceViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryExcuseEvidenceViewDto> get serializer =>
      _$TertiaryExcuseEvidenceViewDtoSerializer();
}

class _$TertiaryExcuseEvidenceViewDtoSerializer
    implements PrimitiveSerializer<TertiaryExcuseEvidenceViewDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryExcuseEvidenceViewDto,
    _$TertiaryExcuseEvidenceViewDto,
  ];

  @override
  final String wireName = r'TertiaryExcuseEvidenceViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryExcuseEvidenceViewDto object, {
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
      specifiedType: const FullType(TertiaryExcuseEvidenceViewDtoOutcomeEnum),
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
    yield r'evidence';
    yield serializers.serialize(
      object.evidence,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryExcuseEvidenceItemDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryExcuseEvidenceViewDto object, {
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
    required TertiaryExcuseEvidenceViewDtoBuilder result,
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
                      TertiaryExcuseEvidenceViewDtoOutcomeEnum,
                    ),
                  )
                  as TertiaryExcuseEvidenceViewDtoOutcomeEnum;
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
        case r'evidence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryExcuseEvidenceItemDto),
                    ]),
                  )
                  as BuiltList<TertiaryExcuseEvidenceItemDto>;
          result.evidence.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryExcuseEvidenceViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryExcuseEvidenceViewDtoBuilder();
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

class TertiaryExcuseEvidenceViewDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'REQUESTED')
  static const TertiaryExcuseEvidenceViewDtoOutcomeEnum REQUESTED =
      _$tertiaryExcuseEvidenceViewDtoOutcomeEnum_REQUESTED;
  @BuiltValueEnumConst(wireName: r'APPROVED')
  static const TertiaryExcuseEvidenceViewDtoOutcomeEnum APPROVED =
      _$tertiaryExcuseEvidenceViewDtoOutcomeEnum_APPROVED;
  @BuiltValueEnumConst(wireName: r'REJECTED')
  static const TertiaryExcuseEvidenceViewDtoOutcomeEnum REJECTED =
      _$tertiaryExcuseEvidenceViewDtoOutcomeEnum_REJECTED;

  static Serializer<TertiaryExcuseEvidenceViewDtoOutcomeEnum> get serializer =>
      _$tertiaryExcuseEvidenceViewDtoOutcomeEnumSerializer;

  const TertiaryExcuseEvidenceViewDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<TertiaryExcuseEvidenceViewDtoOutcomeEnum> get values =>
      _$tertiaryExcuseEvidenceViewDtoOutcomeEnumValues;
  static TertiaryExcuseEvidenceViewDtoOutcomeEnum valueOf(String name) =>
      _$tertiaryExcuseEvidenceViewDtoOutcomeEnumValueOf(name);
}
