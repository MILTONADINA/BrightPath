//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_award_decision_dto.g.dart';

/// RecordAwardDecisionDto
///
/// Properties:
/// * [intentId] - Client idempotency key
/// * [studentId]
/// * [awardCode] - Award identifier
/// * [status]
/// * [consent] - Learner consent for disclosure. Completing a programme never implies granted.
/// * [correctsDecisionId] - FR-022: the award decision this row corrects. The original row is kept; this row is the new current state for the award.
@BuiltValue()
abstract class RecordAwardDecisionDto
    implements Built<RecordAwardDecisionDto, RecordAwardDecisionDtoBuilder> {
  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Award identifier
  @BuiltValueField(wireName: r'award_code')
  String get awardCode;

  @BuiltValueField(wireName: r'status')
  RecordAwardDecisionDtoStatusEnum get status;
  // enum statusEnum {  approved,  pending,  withdrawn,  };

  /// Learner consent for disclosure. Completing a programme never implies granted.
  @BuiltValueField(wireName: r'consent')
  RecordAwardDecisionDtoConsentEnum get consent;
  // enum consentEnum {  granted,  not_recorded,  withdrawn,  };

  /// FR-022: the award decision this row corrects. The original row is kept; this row is the new current state for the award.
  @BuiltValueField(wireName: r'corrects_decision_id')
  String? get correctsDecisionId;

  RecordAwardDecisionDto._();

  factory RecordAwardDecisionDto([
    void updates(RecordAwardDecisionDtoBuilder b),
  ]) = _$RecordAwardDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordAwardDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordAwardDecisionDto> get serializer =>
      _$RecordAwardDecisionDtoSerializer();
}

class _$RecordAwardDecisionDtoSerializer
    implements PrimitiveSerializer<RecordAwardDecisionDto> {
  @override
  final Iterable<Type> types = const [
    RecordAwardDecisionDto,
    _$RecordAwardDecisionDto,
  ];

  @override
  final String wireName = r'RecordAwardDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordAwardDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'award_code';
    yield serializers.serialize(
      object.awardCode,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(RecordAwardDecisionDtoStatusEnum),
    );
    yield r'consent';
    yield serializers.serialize(
      object.consent,
      specifiedType: const FullType(RecordAwardDecisionDtoConsentEnum),
    );
    if (object.correctsDecisionId != null) {
      yield r'corrects_decision_id';
      yield serializers.serialize(
        object.correctsDecisionId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordAwardDecisionDto object, {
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
    required RecordAwardDecisionDtoBuilder result,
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
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'award_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.awardCode = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordAwardDecisionDtoStatusEnum,
                    ),
                  )
                  as RecordAwardDecisionDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'consent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordAwardDecisionDtoConsentEnum,
                    ),
                  )
                  as RecordAwardDecisionDtoConsentEnum;
          result.consent = valueDes;
          break;
        case r'corrects_decision_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.correctsDecisionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordAwardDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordAwardDecisionDtoBuilder();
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

class RecordAwardDecisionDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'approved')
  static const RecordAwardDecisionDtoStatusEnum approved =
      _$recordAwardDecisionDtoStatusEnum_approved;
  @BuiltValueEnumConst(wireName: r'pending')
  static const RecordAwardDecisionDtoStatusEnum pending =
      _$recordAwardDecisionDtoStatusEnum_pending;
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const RecordAwardDecisionDtoStatusEnum withdrawn =
      _$recordAwardDecisionDtoStatusEnum_withdrawn;

  static Serializer<RecordAwardDecisionDtoStatusEnum> get serializer =>
      _$recordAwardDecisionDtoStatusEnumSerializer;

  const RecordAwardDecisionDtoStatusEnum._(String name) : super(name);

  static BuiltSet<RecordAwardDecisionDtoStatusEnum> get values =>
      _$recordAwardDecisionDtoStatusEnumValues;
  static RecordAwardDecisionDtoStatusEnum valueOf(String name) =>
      _$recordAwardDecisionDtoStatusEnumValueOf(name);
}

class RecordAwardDecisionDtoConsentEnum extends EnumClass {
  /// Learner consent for disclosure. Completing a programme never implies granted.
  @BuiltValueEnumConst(wireName: r'granted')
  static const RecordAwardDecisionDtoConsentEnum granted =
      _$recordAwardDecisionDtoConsentEnum_granted;

  /// Learner consent for disclosure. Completing a programme never implies granted.
  @BuiltValueEnumConst(wireName: r'not_recorded')
  static const RecordAwardDecisionDtoConsentEnum notRecorded =
      _$recordAwardDecisionDtoConsentEnum_notRecorded;

  /// Learner consent for disclosure. Completing a programme never implies granted.
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const RecordAwardDecisionDtoConsentEnum withdrawn =
      _$recordAwardDecisionDtoConsentEnum_withdrawn;

  static Serializer<RecordAwardDecisionDtoConsentEnum> get serializer =>
      _$recordAwardDecisionDtoConsentEnumSerializer;

  const RecordAwardDecisionDtoConsentEnum._(String name) : super(name);

  static BuiltSet<RecordAwardDecisionDtoConsentEnum> get values =>
      _$recordAwardDecisionDtoConsentEnumValues;
  static RecordAwardDecisionDtoConsentEnum valueOf(String name) =>
      _$recordAwardDecisionDtoConsentEnumValueOf(name);
}
