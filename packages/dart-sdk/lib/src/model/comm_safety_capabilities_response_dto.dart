//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_safety_capabilities_response_dto.g.dart';

/// CommSafetyCapabilitiesResponseDto
///
/// Properties:
/// * [capabilities] - Capabilities the server would currently grant the caller.
/// * [undetermined] - Capabilities the server could not determine; never to be read as granted or as refused.
@BuiltValue()
abstract class CommSafetyCapabilitiesResponseDto
    implements
        Built<CommSafetyCapabilitiesResponseDto,
            CommSafetyCapabilitiesResponseDtoBuilder> {
  /// Capabilities the server would currently grant the caller.
  @BuiltValueField(wireName: r'capabilities')
  BuiltList<CommSafetyCapabilitiesResponseDtoCapabilitiesEnum> get capabilities;
  // enum capabilitiesEnum {  communication.block,  communication.report,  communication.preference.set,  communication.moderation.view,  communication.moderation.triage,  communication.moderation.decide,  communication.moderation.appeal.resolve,  communication.moderation.restrict,  communication.moderation.restore,  communication.outbox.read,  communication.emergency.initiate,  communication.emergency.confirm,  communication.emergency.exception,  communication.emergency.escalate,  communication.emergency.cancel,  communication.emergency.close,  };

  /// Capabilities the server could not determine; never to be read as granted or as refused.
  @BuiltValueField(wireName: r'undetermined')
  BuiltList<CommSafetyCapabilitiesResponseDtoUndeterminedEnum> get undetermined;
  // enum undeterminedEnum {  communication.block,  communication.report,  communication.preference.set,  communication.moderation.view,  communication.moderation.triage,  communication.moderation.decide,  communication.moderation.appeal.resolve,  communication.moderation.restrict,  communication.moderation.restore,  communication.outbox.read,  communication.emergency.initiate,  communication.emergency.confirm,  communication.emergency.exception,  communication.emergency.escalate,  communication.emergency.cancel,  communication.emergency.close,  };

  CommSafetyCapabilitiesResponseDto._();

  factory CommSafetyCapabilitiesResponseDto(
          [void updates(CommSafetyCapabilitiesResponseDtoBuilder b)]) =
      _$CommSafetyCapabilitiesResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommSafetyCapabilitiesResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommSafetyCapabilitiesResponseDto> get serializer =>
      _$CommSafetyCapabilitiesResponseDtoSerializer();
}

class _$CommSafetyCapabilitiesResponseDtoSerializer
    implements PrimitiveSerializer<CommSafetyCapabilitiesResponseDto> {
  @override
  final Iterable<Type> types = const [
    CommSafetyCapabilitiesResponseDto,
    _$CommSafetyCapabilitiesResponseDto
  ];

  @override
  final String wireName = r'CommSafetyCapabilitiesResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommSafetyCapabilitiesResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'capabilities';
    yield serializers.serialize(
      object.capabilities,
      specifiedType: const FullType(BuiltList,
          [FullType(CommSafetyCapabilitiesResponseDtoCapabilitiesEnum)]),
    );
    yield r'undetermined';
    yield serializers.serialize(
      object.undetermined,
      specifiedType: const FullType(BuiltList,
          [FullType(CommSafetyCapabilitiesResponseDtoUndeterminedEnum)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommSafetyCapabilitiesResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CommSafetyCapabilitiesResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'capabilities':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList,
                [FullType(CommSafetyCapabilitiesResponseDtoCapabilitiesEnum)]),
          ) as BuiltList<CommSafetyCapabilitiesResponseDtoCapabilitiesEnum>;
          result.capabilities.replace(valueDes);
          break;
        case r'undetermined':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList,
                [FullType(CommSafetyCapabilitiesResponseDtoUndeterminedEnum)]),
          ) as BuiltList<CommSafetyCapabilitiesResponseDtoUndeterminedEnum>;
          result.undetermined.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommSafetyCapabilitiesResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommSafetyCapabilitiesResponseDtoBuilder();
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

class CommSafetyCapabilitiesResponseDtoCapabilitiesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'communication.block')
  static const CommSafetyCapabilitiesResponseDtoCapabilitiesEnum
      communicationPeriodBlock =
      _$commSafetyCapabilitiesResponseDtoCapabilitiesEnum_communicationPeriodBlock;
  @BuiltValueEnumConst(wireName: r'communication.report')
  static const CommSafetyCapabilitiesResponseDtoCapabilitiesEnum
      communicationPeriodReport =
      _$commSafetyCapabilitiesResponseDtoCapabilitiesEnum_communicationPeriodReport;
  @BuiltValueEnumConst(wireName: r'communication.preference.set')
  static const CommSafetyCapabilitiesResponseDtoCapabilitiesEnum
      communicationPeriodPreferencePeriodSet =
      _$commSafetyCapabilitiesResponseDtoCapabilitiesEnum_communicationPeriodPreferencePeriodSet;
  @BuiltValueEnumConst(wireName: r'communication.moderation.view')
  static const CommSafetyCapabilitiesResponseDtoCapabilitiesEnum
      communicationPeriodModerationPeriodView =
      _$commSafetyCapabilitiesResponseDtoCapabilitiesEnum_communicationPeriodModerationPeriodView;
  @BuiltValueEnumConst(wireName: r'communication.moderation.triage')
  static const CommSafetyCapabilitiesResponseDtoCapabilitiesEnum
      communicationPeriodModerationPeriodTriage =
      _$commSafetyCapabilitiesResponseDtoCapabilitiesEnum_communicationPeriodModerationPeriodTriage;
  @BuiltValueEnumConst(wireName: r'communication.moderation.decide')
  static const CommSafetyCapabilitiesResponseDtoCapabilitiesEnum
      communicationPeriodModerationPeriodDecide =
      _$commSafetyCapabilitiesResponseDtoCapabilitiesEnum_communicationPeriodModerationPeriodDecide;
  @BuiltValueEnumConst(wireName: r'communication.moderation.appeal.resolve')
  static const CommSafetyCapabilitiesResponseDtoCapabilitiesEnum
      communicationPeriodModerationPeriodAppealPeriodResolve =
      _$commSafetyCapabilitiesResponseDtoCapabilitiesEnum_communicationPeriodModerationPeriodAppealPeriodResolve;
  @BuiltValueEnumConst(wireName: r'communication.moderation.restrict')
  static const CommSafetyCapabilitiesResponseDtoCapabilitiesEnum
      communicationPeriodModerationPeriodRestrict =
      _$commSafetyCapabilitiesResponseDtoCapabilitiesEnum_communicationPeriodModerationPeriodRestrict;
  @BuiltValueEnumConst(wireName: r'communication.moderation.restore')
  static const CommSafetyCapabilitiesResponseDtoCapabilitiesEnum
      communicationPeriodModerationPeriodRestore =
      _$commSafetyCapabilitiesResponseDtoCapabilitiesEnum_communicationPeriodModerationPeriodRestore;
  @BuiltValueEnumConst(wireName: r'communication.outbox.read')
  static const CommSafetyCapabilitiesResponseDtoCapabilitiesEnum
      communicationPeriodOutboxPeriodRead =
      _$commSafetyCapabilitiesResponseDtoCapabilitiesEnum_communicationPeriodOutboxPeriodRead;
  @BuiltValueEnumConst(wireName: r'communication.emergency.initiate')
  static const CommSafetyCapabilitiesResponseDtoCapabilitiesEnum
      communicationPeriodEmergencyPeriodInitiate =
      _$commSafetyCapabilitiesResponseDtoCapabilitiesEnum_communicationPeriodEmergencyPeriodInitiate;
  @BuiltValueEnumConst(wireName: r'communication.emergency.confirm')
  static const CommSafetyCapabilitiesResponseDtoCapabilitiesEnum
      communicationPeriodEmergencyPeriodConfirm =
      _$commSafetyCapabilitiesResponseDtoCapabilitiesEnum_communicationPeriodEmergencyPeriodConfirm;
  @BuiltValueEnumConst(wireName: r'communication.emergency.exception')
  static const CommSafetyCapabilitiesResponseDtoCapabilitiesEnum
      communicationPeriodEmergencyPeriodException =
      _$commSafetyCapabilitiesResponseDtoCapabilitiesEnum_communicationPeriodEmergencyPeriodException;
  @BuiltValueEnumConst(wireName: r'communication.emergency.escalate')
  static const CommSafetyCapabilitiesResponseDtoCapabilitiesEnum
      communicationPeriodEmergencyPeriodEscalate =
      _$commSafetyCapabilitiesResponseDtoCapabilitiesEnum_communicationPeriodEmergencyPeriodEscalate;
  @BuiltValueEnumConst(wireName: r'communication.emergency.cancel')
  static const CommSafetyCapabilitiesResponseDtoCapabilitiesEnum
      communicationPeriodEmergencyPeriodCancel =
      _$commSafetyCapabilitiesResponseDtoCapabilitiesEnum_communicationPeriodEmergencyPeriodCancel;
  @BuiltValueEnumConst(wireName: r'communication.emergency.close')
  static const CommSafetyCapabilitiesResponseDtoCapabilitiesEnum
      communicationPeriodEmergencyPeriodClose =
      _$commSafetyCapabilitiesResponseDtoCapabilitiesEnum_communicationPeriodEmergencyPeriodClose;

  static Serializer<CommSafetyCapabilitiesResponseDtoCapabilitiesEnum>
      get serializer =>
          _$commSafetyCapabilitiesResponseDtoCapabilitiesEnumSerializer;

  const CommSafetyCapabilitiesResponseDtoCapabilitiesEnum._(String name)
      : super(name);

  static BuiltSet<CommSafetyCapabilitiesResponseDtoCapabilitiesEnum>
      get values => _$commSafetyCapabilitiesResponseDtoCapabilitiesEnumValues;
  static CommSafetyCapabilitiesResponseDtoCapabilitiesEnum valueOf(
          String name) =>
      _$commSafetyCapabilitiesResponseDtoCapabilitiesEnumValueOf(name);
}

class CommSafetyCapabilitiesResponseDtoUndeterminedEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'communication.block')
  static const CommSafetyCapabilitiesResponseDtoUndeterminedEnum
      communicationPeriodBlock =
      _$commSafetyCapabilitiesResponseDtoUndeterminedEnum_communicationPeriodBlock;
  @BuiltValueEnumConst(wireName: r'communication.report')
  static const CommSafetyCapabilitiesResponseDtoUndeterminedEnum
      communicationPeriodReport =
      _$commSafetyCapabilitiesResponseDtoUndeterminedEnum_communicationPeriodReport;
  @BuiltValueEnumConst(wireName: r'communication.preference.set')
  static const CommSafetyCapabilitiesResponseDtoUndeterminedEnum
      communicationPeriodPreferencePeriodSet =
      _$commSafetyCapabilitiesResponseDtoUndeterminedEnum_communicationPeriodPreferencePeriodSet;
  @BuiltValueEnumConst(wireName: r'communication.moderation.view')
  static const CommSafetyCapabilitiesResponseDtoUndeterminedEnum
      communicationPeriodModerationPeriodView =
      _$commSafetyCapabilitiesResponseDtoUndeterminedEnum_communicationPeriodModerationPeriodView;
  @BuiltValueEnumConst(wireName: r'communication.moderation.triage')
  static const CommSafetyCapabilitiesResponseDtoUndeterminedEnum
      communicationPeriodModerationPeriodTriage =
      _$commSafetyCapabilitiesResponseDtoUndeterminedEnum_communicationPeriodModerationPeriodTriage;
  @BuiltValueEnumConst(wireName: r'communication.moderation.decide')
  static const CommSafetyCapabilitiesResponseDtoUndeterminedEnum
      communicationPeriodModerationPeriodDecide =
      _$commSafetyCapabilitiesResponseDtoUndeterminedEnum_communicationPeriodModerationPeriodDecide;
  @BuiltValueEnumConst(wireName: r'communication.moderation.appeal.resolve')
  static const CommSafetyCapabilitiesResponseDtoUndeterminedEnum
      communicationPeriodModerationPeriodAppealPeriodResolve =
      _$commSafetyCapabilitiesResponseDtoUndeterminedEnum_communicationPeriodModerationPeriodAppealPeriodResolve;
  @BuiltValueEnumConst(wireName: r'communication.moderation.restrict')
  static const CommSafetyCapabilitiesResponseDtoUndeterminedEnum
      communicationPeriodModerationPeriodRestrict =
      _$commSafetyCapabilitiesResponseDtoUndeterminedEnum_communicationPeriodModerationPeriodRestrict;
  @BuiltValueEnumConst(wireName: r'communication.moderation.restore')
  static const CommSafetyCapabilitiesResponseDtoUndeterminedEnum
      communicationPeriodModerationPeriodRestore =
      _$commSafetyCapabilitiesResponseDtoUndeterminedEnum_communicationPeriodModerationPeriodRestore;
  @BuiltValueEnumConst(wireName: r'communication.outbox.read')
  static const CommSafetyCapabilitiesResponseDtoUndeterminedEnum
      communicationPeriodOutboxPeriodRead =
      _$commSafetyCapabilitiesResponseDtoUndeterminedEnum_communicationPeriodOutboxPeriodRead;
  @BuiltValueEnumConst(wireName: r'communication.emergency.initiate')
  static const CommSafetyCapabilitiesResponseDtoUndeterminedEnum
      communicationPeriodEmergencyPeriodInitiate =
      _$commSafetyCapabilitiesResponseDtoUndeterminedEnum_communicationPeriodEmergencyPeriodInitiate;
  @BuiltValueEnumConst(wireName: r'communication.emergency.confirm')
  static const CommSafetyCapabilitiesResponseDtoUndeterminedEnum
      communicationPeriodEmergencyPeriodConfirm =
      _$commSafetyCapabilitiesResponseDtoUndeterminedEnum_communicationPeriodEmergencyPeriodConfirm;
  @BuiltValueEnumConst(wireName: r'communication.emergency.exception')
  static const CommSafetyCapabilitiesResponseDtoUndeterminedEnum
      communicationPeriodEmergencyPeriodException =
      _$commSafetyCapabilitiesResponseDtoUndeterminedEnum_communicationPeriodEmergencyPeriodException;
  @BuiltValueEnumConst(wireName: r'communication.emergency.escalate')
  static const CommSafetyCapabilitiesResponseDtoUndeterminedEnum
      communicationPeriodEmergencyPeriodEscalate =
      _$commSafetyCapabilitiesResponseDtoUndeterminedEnum_communicationPeriodEmergencyPeriodEscalate;
  @BuiltValueEnumConst(wireName: r'communication.emergency.cancel')
  static const CommSafetyCapabilitiesResponseDtoUndeterminedEnum
      communicationPeriodEmergencyPeriodCancel =
      _$commSafetyCapabilitiesResponseDtoUndeterminedEnum_communicationPeriodEmergencyPeriodCancel;
  @BuiltValueEnumConst(wireName: r'communication.emergency.close')
  static const CommSafetyCapabilitiesResponseDtoUndeterminedEnum
      communicationPeriodEmergencyPeriodClose =
      _$commSafetyCapabilitiesResponseDtoUndeterminedEnum_communicationPeriodEmergencyPeriodClose;

  static Serializer<CommSafetyCapabilitiesResponseDtoUndeterminedEnum>
      get serializer =>
          _$commSafetyCapabilitiesResponseDtoUndeterminedEnumSerializer;

  const CommSafetyCapabilitiesResponseDtoUndeterminedEnum._(String name)
      : super(name);

  static BuiltSet<CommSafetyCapabilitiesResponseDtoUndeterminedEnum>
      get values => _$commSafetyCapabilitiesResponseDtoUndeterminedEnumValues;
  static CommSafetyCapabilitiesResponseDtoUndeterminedEnum valueOf(
          String name) =>
      _$commSafetyCapabilitiesResponseDtoUndeterminedEnumValueOf(name);
}
