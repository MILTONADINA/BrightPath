//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_lead_follow_up_view.g.dart';

/// AdmissionsLeadFollowUpView
///
/// Properties:
/// * [id]
/// * [leadId]
/// * [purpose]
/// * [channel]
/// * [disposition]
/// * [assignedOwnerId]
/// * [intentId]
/// * [leadState]
/// * [createdAt]
@BuiltValue()
abstract class AdmissionsLeadFollowUpView
    implements
        Built<AdmissionsLeadFollowUpView, AdmissionsLeadFollowUpViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'lead_id')
  String get leadId;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'channel')
  String get channel;

  @BuiltValueField(wireName: r'disposition')
  AdmissionsLeadFollowUpViewDispositionEnum get disposition;
  // enum dispositionEnum {  CONTACTED,  NO_ANSWER,  PROVIDER_TIMEOUT,  WRONG_RECIPIENT,  OPT_OUT,  APPROVED_FOR_APPLICATION,  NOT_PURSUED,  };

  @BuiltValueField(wireName: r'assigned_owner_id')
  String get assignedOwnerId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'lead_state')
  AdmissionsLeadFollowUpViewLeadStateEnum get leadState;
  // enum leadStateEnum {  PENDING_FOLLOW_UP,  CONVERTED,  CLOSED,  };

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AdmissionsLeadFollowUpView._();

  factory AdmissionsLeadFollowUpView([
    void updates(AdmissionsLeadFollowUpViewBuilder b),
  ]) = _$AdmissionsLeadFollowUpView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsLeadFollowUpViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsLeadFollowUpView> get serializer =>
      _$AdmissionsLeadFollowUpViewSerializer();
}

class _$AdmissionsLeadFollowUpViewSerializer
    implements PrimitiveSerializer<AdmissionsLeadFollowUpView> {
  @override
  final Iterable<Type> types = const [
    AdmissionsLeadFollowUpView,
    _$AdmissionsLeadFollowUpView,
  ];

  @override
  final String wireName = r'AdmissionsLeadFollowUpView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsLeadFollowUpView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'lead_id';
    yield serializers.serialize(
      object.leadId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(String),
    );
    yield r'disposition';
    yield serializers.serialize(
      object.disposition,
      specifiedType: const FullType(AdmissionsLeadFollowUpViewDispositionEnum),
    );
    yield r'assigned_owner_id';
    yield serializers.serialize(
      object.assignedOwnerId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'lead_state';
    yield serializers.serialize(
      object.leadState,
      specifiedType: const FullType(AdmissionsLeadFollowUpViewLeadStateEnum),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsLeadFollowUpView object, {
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
    required AdmissionsLeadFollowUpViewBuilder result,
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
        case r'lead_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.leadId = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.channel = valueDes;
          break;
        case r'disposition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AdmissionsLeadFollowUpViewDispositionEnum,
                    ),
                  )
                  as AdmissionsLeadFollowUpViewDispositionEnum;
          result.disposition = valueDes;
          break;
        case r'assigned_owner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assignedOwnerId = valueDes;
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
        case r'lead_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AdmissionsLeadFollowUpViewLeadStateEnum,
                    ),
                  )
                  as AdmissionsLeadFollowUpViewLeadStateEnum;
          result.leadState = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsLeadFollowUpView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsLeadFollowUpViewBuilder();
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

class AdmissionsLeadFollowUpViewDispositionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CONTACTED')
  static const AdmissionsLeadFollowUpViewDispositionEnum CONTACTED =
      _$admissionsLeadFollowUpViewDispositionEnum_CONTACTED;
  @BuiltValueEnumConst(wireName: r'NO_ANSWER')
  static const AdmissionsLeadFollowUpViewDispositionEnum NO_ANSWER =
      _$admissionsLeadFollowUpViewDispositionEnum_NO_ANSWER;
  @BuiltValueEnumConst(wireName: r'PROVIDER_TIMEOUT')
  static const AdmissionsLeadFollowUpViewDispositionEnum PROVIDER_TIMEOUT =
      _$admissionsLeadFollowUpViewDispositionEnum_PROVIDER_TIMEOUT;
  @BuiltValueEnumConst(wireName: r'WRONG_RECIPIENT')
  static const AdmissionsLeadFollowUpViewDispositionEnum WRONG_RECIPIENT =
      _$admissionsLeadFollowUpViewDispositionEnum_WRONG_RECIPIENT;
  @BuiltValueEnumConst(wireName: r'OPT_OUT')
  static const AdmissionsLeadFollowUpViewDispositionEnum OPT_OUT =
      _$admissionsLeadFollowUpViewDispositionEnum_OPT_OUT;
  @BuiltValueEnumConst(wireName: r'APPROVED_FOR_APPLICATION')
  static const AdmissionsLeadFollowUpViewDispositionEnum
  APPROVED_FOR_APPLICATION =
      _$admissionsLeadFollowUpViewDispositionEnum_APPROVED_FOR_APPLICATION;
  @BuiltValueEnumConst(wireName: r'NOT_PURSUED')
  static const AdmissionsLeadFollowUpViewDispositionEnum NOT_PURSUED =
      _$admissionsLeadFollowUpViewDispositionEnum_NOT_PURSUED;

  static Serializer<AdmissionsLeadFollowUpViewDispositionEnum> get serializer =>
      _$admissionsLeadFollowUpViewDispositionEnumSerializer;

  const AdmissionsLeadFollowUpViewDispositionEnum._(String name) : super(name);

  static BuiltSet<AdmissionsLeadFollowUpViewDispositionEnum> get values =>
      _$admissionsLeadFollowUpViewDispositionEnumValues;
  static AdmissionsLeadFollowUpViewDispositionEnum valueOf(String name) =>
      _$admissionsLeadFollowUpViewDispositionEnumValueOf(name);
}

class AdmissionsLeadFollowUpViewLeadStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PENDING_FOLLOW_UP')
  static const AdmissionsLeadFollowUpViewLeadStateEnum PENDING_FOLLOW_UP =
      _$admissionsLeadFollowUpViewLeadStateEnum_PENDING_FOLLOW_UP;
  @BuiltValueEnumConst(wireName: r'CONVERTED')
  static const AdmissionsLeadFollowUpViewLeadStateEnum CONVERTED =
      _$admissionsLeadFollowUpViewLeadStateEnum_CONVERTED;
  @BuiltValueEnumConst(wireName: r'CLOSED')
  static const AdmissionsLeadFollowUpViewLeadStateEnum CLOSED =
      _$admissionsLeadFollowUpViewLeadStateEnum_CLOSED;

  static Serializer<AdmissionsLeadFollowUpViewLeadStateEnum> get serializer =>
      _$admissionsLeadFollowUpViewLeadStateEnumSerializer;

  const AdmissionsLeadFollowUpViewLeadStateEnum._(String name) : super(name);

  static BuiltSet<AdmissionsLeadFollowUpViewLeadStateEnum> get values =>
      _$admissionsLeadFollowUpViewLeadStateEnumValues;
  static AdmissionsLeadFollowUpViewLeadStateEnum valueOf(String name) =>
      _$admissionsLeadFollowUpViewLeadStateEnumValueOf(name);
}
