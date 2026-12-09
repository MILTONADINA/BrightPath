//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_mode_custody_profile_dto.g.dart';

/// RecordModeCustodyProfileDto
///
/// Properties:
/// * [examMode]
/// * [expectedVersion] - Latest profile version for this mode the caller read (0 when none); a stale value is refused
/// * [custodyRef] - Reference to the custody policy for this mode
/// * [identityRef] - Reference to the identity check for this mode
/// * [accessibleParticipationRef] - Reference to accessible participation rules
/// * [timingRef] - Reference to the timing rules
/// * [submissionReceiptRef] - Reference to authorised submission and receipt
/// * [interruptionRecoveryRef] - Reference to interruption recovery
/// * [intentId] - Client idempotency key
@BuiltValue()
abstract class RecordModeCustodyProfileDto
    implements
        Built<RecordModeCustodyProfileDto, RecordModeCustodyProfileDtoBuilder> {
  @BuiltValueField(wireName: r'exam_mode')
  RecordModeCustodyProfileDtoExamModeEnum get examMode;
  // enum examModeEnum {  written,  practical,  oral,  competency,  external,  digital,  take_home,  };

  /// Latest profile version for this mode the caller read (0 when none); a stale value is refused
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  /// Reference to the custody policy for this mode
  @BuiltValueField(wireName: r'custody_ref')
  String get custodyRef;

  /// Reference to the identity check for this mode
  @BuiltValueField(wireName: r'identity_ref')
  String get identityRef;

  /// Reference to accessible participation rules
  @BuiltValueField(wireName: r'accessible_participation_ref')
  String get accessibleParticipationRef;

  /// Reference to the timing rules
  @BuiltValueField(wireName: r'timing_ref')
  String get timingRef;

  /// Reference to authorised submission and receipt
  @BuiltValueField(wireName: r'submission_receipt_ref')
  String get submissionReceiptRef;

  /// Reference to interruption recovery
  @BuiltValueField(wireName: r'interruption_recovery_ref')
  String get interruptionRecoveryRef;

  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RecordModeCustodyProfileDto._();

  factory RecordModeCustodyProfileDto([
    void updates(RecordModeCustodyProfileDtoBuilder b),
  ]) = _$RecordModeCustodyProfileDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordModeCustodyProfileDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordModeCustodyProfileDto> get serializer =>
      _$RecordModeCustodyProfileDtoSerializer();
}

class _$RecordModeCustodyProfileDtoSerializer
    implements PrimitiveSerializer<RecordModeCustodyProfileDto> {
  @override
  final Iterable<Type> types = const [
    RecordModeCustodyProfileDto,
    _$RecordModeCustodyProfileDto,
  ];

  @override
  final String wireName = r'RecordModeCustodyProfileDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordModeCustodyProfileDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'exam_mode';
    yield serializers.serialize(
      object.examMode,
      specifiedType: const FullType(RecordModeCustodyProfileDtoExamModeEnum),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'custody_ref';
    yield serializers.serialize(
      object.custodyRef,
      specifiedType: const FullType(String),
    );
    yield r'identity_ref';
    yield serializers.serialize(
      object.identityRef,
      specifiedType: const FullType(String),
    );
    yield r'accessible_participation_ref';
    yield serializers.serialize(
      object.accessibleParticipationRef,
      specifiedType: const FullType(String),
    );
    yield r'timing_ref';
    yield serializers.serialize(
      object.timingRef,
      specifiedType: const FullType(String),
    );
    yield r'submission_receipt_ref';
    yield serializers.serialize(
      object.submissionReceiptRef,
      specifiedType: const FullType(String),
    );
    yield r'interruption_recovery_ref';
    yield serializers.serialize(
      object.interruptionRecoveryRef,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordModeCustodyProfileDto object, {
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
    required RecordModeCustodyProfileDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'exam_mode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordModeCustodyProfileDtoExamModeEnum,
                    ),
                  )
                  as RecordModeCustodyProfileDtoExamModeEnum;
          result.examMode = valueDes;
          break;
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'custody_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.custodyRef = valueDes;
          break;
        case r'identity_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.identityRef = valueDes;
          break;
        case r'accessible_participation_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.accessibleParticipationRef = valueDes;
          break;
        case r'timing_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.timingRef = valueDes;
          break;
        case r'submission_receipt_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.submissionReceiptRef = valueDes;
          break;
        case r'interruption_recovery_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.interruptionRecoveryRef = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordModeCustodyProfileDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordModeCustodyProfileDtoBuilder();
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

class RecordModeCustodyProfileDtoExamModeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'written')
  static const RecordModeCustodyProfileDtoExamModeEnum written =
      _$recordModeCustodyProfileDtoExamModeEnum_written;
  @BuiltValueEnumConst(wireName: r'practical')
  static const RecordModeCustodyProfileDtoExamModeEnum practical =
      _$recordModeCustodyProfileDtoExamModeEnum_practical;
  @BuiltValueEnumConst(wireName: r'oral')
  static const RecordModeCustodyProfileDtoExamModeEnum oral =
      _$recordModeCustodyProfileDtoExamModeEnum_oral;
  @BuiltValueEnumConst(wireName: r'competency')
  static const RecordModeCustodyProfileDtoExamModeEnum competency =
      _$recordModeCustodyProfileDtoExamModeEnum_competency;
  @BuiltValueEnumConst(wireName: r'external')
  static const RecordModeCustodyProfileDtoExamModeEnum external_ =
      _$recordModeCustodyProfileDtoExamModeEnum_external_;
  @BuiltValueEnumConst(wireName: r'digital')
  static const RecordModeCustodyProfileDtoExamModeEnum digital =
      _$recordModeCustodyProfileDtoExamModeEnum_digital;
  @BuiltValueEnumConst(wireName: r'take_home')
  static const RecordModeCustodyProfileDtoExamModeEnum takeHome =
      _$recordModeCustodyProfileDtoExamModeEnum_takeHome;

  static Serializer<RecordModeCustodyProfileDtoExamModeEnum> get serializer =>
      _$recordModeCustodyProfileDtoExamModeEnumSerializer;

  const RecordModeCustodyProfileDtoExamModeEnum._(String name) : super(name);

  static BuiltSet<RecordModeCustodyProfileDtoExamModeEnum> get values =>
      _$recordModeCustodyProfileDtoExamModeEnumValues;
  static RecordModeCustodyProfileDtoExamModeEnum valueOf(String name) =>
      _$recordModeCustodyProfileDtoExamModeEnumValueOf(name);
}
