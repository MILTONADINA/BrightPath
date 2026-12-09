//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'native_offline_journeys_registry_entry_dto.g.dart';

/// NativeOfflineJourneysRegistryEntryDto
///
/// Properties:
/// * [code]
/// * [status]
/// * [meaning]
/// * [messageKey]
/// * [details]
/// * [retryability]
/// * [reconciliation]
/// * [clientTransition]
/// * [disclosure]
@BuiltValue()
abstract class NativeOfflineJourneysRegistryEntryDto
    implements
        Built<
          NativeOfflineJourneysRegistryEntryDto,
          NativeOfflineJourneysRegistryEntryDtoBuilder
        > {
  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'status')
  num get status;

  @BuiltValueField(wireName: r'meaning')
  String get meaning;

  @BuiltValueField(wireName: r'message_key')
  String get messageKey;

  @BuiltValueField(wireName: r'details')
  BuiltList<String> get details;

  @BuiltValueField(wireName: r'retryability')
  NativeOfflineJourneysRegistryEntryDtoRetryabilityEnum get retryability;
  // enum retryabilityEnum {  never,  after_user_action,  after_retry_after,  with_backoff,  reconcile_first,  };

  @BuiltValueField(wireName: r'reconciliation')
  NativeOfflineJourneysRegistryEntryDtoReconciliationEnum get reconciliation;
  // enum reconciliationEnum {  none,  replay_same_intent,  read_status_by_intent,  resolve_conflict,  };

  @BuiltValueField(wireName: r'client_transition')
  NativeOfflineJourneysRegistryEntryDtoClientTransitionEnum
  get clientTransition;
  // enum clientTransitionEnum {  show_field_errors,  sign_in_again,  access_removed,  not_available_for_school,  update_app,  provider_wait_and_check_status,  review_conflict,  retry_later,  check_result,  unavailable,  };

  @BuiltValueField(wireName: r'disclosure')
  NativeOfflineJourneysRegistryEntryDtoDisclosureEnum get disclosure;
  // enum disclosureEnum {  safe_fields_only,  non_disclosing,  opaque,  };

  NativeOfflineJourneysRegistryEntryDto._();

  factory NativeOfflineJourneysRegistryEntryDto([
    void updates(NativeOfflineJourneysRegistryEntryDtoBuilder b),
  ]) = _$NativeOfflineJourneysRegistryEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(NativeOfflineJourneysRegistryEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NativeOfflineJourneysRegistryEntryDto> get serializer =>
      _$NativeOfflineJourneysRegistryEntryDtoSerializer();
}

class _$NativeOfflineJourneysRegistryEntryDtoSerializer
    implements PrimitiveSerializer<NativeOfflineJourneysRegistryEntryDto> {
  @override
  final Iterable<Type> types = const [
    NativeOfflineJourneysRegistryEntryDto,
    _$NativeOfflineJourneysRegistryEntryDto,
  ];

  @override
  final String wireName = r'NativeOfflineJourneysRegistryEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NativeOfflineJourneysRegistryEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(num),
    );
    yield r'meaning';
    yield serializers.serialize(
      object.meaning,
      specifiedType: const FullType(String),
    );
    yield r'message_key';
    yield serializers.serialize(
      object.messageKey,
      specifiedType: const FullType(String),
    );
    yield r'details';
    yield serializers.serialize(
      object.details,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'retryability';
    yield serializers.serialize(
      object.retryability,
      specifiedType: const FullType(
        NativeOfflineJourneysRegistryEntryDtoRetryabilityEnum,
      ),
    );
    yield r'reconciliation';
    yield serializers.serialize(
      object.reconciliation,
      specifiedType: const FullType(
        NativeOfflineJourneysRegistryEntryDtoReconciliationEnum,
      ),
    );
    yield r'client_transition';
    yield serializers.serialize(
      object.clientTransition,
      specifiedType: const FullType(
        NativeOfflineJourneysRegistryEntryDtoClientTransitionEnum,
      ),
    );
    yield r'disclosure';
    yield serializers.serialize(
      object.disclosure,
      specifiedType: const FullType(
        NativeOfflineJourneysRegistryEntryDtoDisclosureEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    NativeOfflineJourneysRegistryEntryDto object, {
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
    required NativeOfflineJourneysRegistryEntryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.status = valueDes;
          break;
        case r'meaning':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.meaning = valueDes;
          break;
        case r'message_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.messageKey = valueDes;
          break;
        case r'details':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.details.replace(valueDes);
          break;
        case r'retryability':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      NativeOfflineJourneysRegistryEntryDtoRetryabilityEnum,
                    ),
                  )
                  as NativeOfflineJourneysRegistryEntryDtoRetryabilityEnum;
          result.retryability = valueDes;
          break;
        case r'reconciliation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      NativeOfflineJourneysRegistryEntryDtoReconciliationEnum,
                    ),
                  )
                  as NativeOfflineJourneysRegistryEntryDtoReconciliationEnum;
          result.reconciliation = valueDes;
          break;
        case r'client_transition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      NativeOfflineJourneysRegistryEntryDtoClientTransitionEnum,
                    ),
                  )
                  as NativeOfflineJourneysRegistryEntryDtoClientTransitionEnum;
          result.clientTransition = valueDes;
          break;
        case r'disclosure':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      NativeOfflineJourneysRegistryEntryDtoDisclosureEnum,
                    ),
                  )
                  as NativeOfflineJourneysRegistryEntryDtoDisclosureEnum;
          result.disclosure = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  NativeOfflineJourneysRegistryEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NativeOfflineJourneysRegistryEntryDtoBuilder();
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

class NativeOfflineJourneysRegistryEntryDtoRetryabilityEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'never')
  static const NativeOfflineJourneysRegistryEntryDtoRetryabilityEnum never =
      _$nativeOfflineJourneysRegistryEntryDtoRetryabilityEnum_never;
  @BuiltValueEnumConst(wireName: r'after_user_action')
  static const NativeOfflineJourneysRegistryEntryDtoRetryabilityEnum
  afterUserAction =
      _$nativeOfflineJourneysRegistryEntryDtoRetryabilityEnum_afterUserAction;
  @BuiltValueEnumConst(wireName: r'after_retry_after')
  static const NativeOfflineJourneysRegistryEntryDtoRetryabilityEnum
  afterRetryAfter =
      _$nativeOfflineJourneysRegistryEntryDtoRetryabilityEnum_afterRetryAfter;
  @BuiltValueEnumConst(wireName: r'with_backoff')
  static const NativeOfflineJourneysRegistryEntryDtoRetryabilityEnum
  withBackoff =
      _$nativeOfflineJourneysRegistryEntryDtoRetryabilityEnum_withBackoff;
  @BuiltValueEnumConst(wireName: r'reconcile_first')
  static const NativeOfflineJourneysRegistryEntryDtoRetryabilityEnum
  reconcileFirst =
      _$nativeOfflineJourneysRegistryEntryDtoRetryabilityEnum_reconcileFirst;

  static Serializer<NativeOfflineJourneysRegistryEntryDtoRetryabilityEnum>
  get serializer =>
      _$nativeOfflineJourneysRegistryEntryDtoRetryabilityEnumSerializer;

  const NativeOfflineJourneysRegistryEntryDtoRetryabilityEnum._(String name)
    : super(name);

  static BuiltSet<NativeOfflineJourneysRegistryEntryDtoRetryabilityEnum>
  get values => _$nativeOfflineJourneysRegistryEntryDtoRetryabilityEnumValues;
  static NativeOfflineJourneysRegistryEntryDtoRetryabilityEnum valueOf(
    String name,
  ) => _$nativeOfflineJourneysRegistryEntryDtoRetryabilityEnumValueOf(name);
}

class NativeOfflineJourneysRegistryEntryDtoReconciliationEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'none')
  static const NativeOfflineJourneysRegistryEntryDtoReconciliationEnum none =
      _$nativeOfflineJourneysRegistryEntryDtoReconciliationEnum_none;
  @BuiltValueEnumConst(wireName: r'replay_same_intent')
  static const NativeOfflineJourneysRegistryEntryDtoReconciliationEnum
  replaySameIntent =
      _$nativeOfflineJourneysRegistryEntryDtoReconciliationEnum_replaySameIntent;
  @BuiltValueEnumConst(wireName: r'read_status_by_intent')
  static const NativeOfflineJourneysRegistryEntryDtoReconciliationEnum
  readStatusByIntent =
      _$nativeOfflineJourneysRegistryEntryDtoReconciliationEnum_readStatusByIntent;
  @BuiltValueEnumConst(wireName: r'resolve_conflict')
  static const NativeOfflineJourneysRegistryEntryDtoReconciliationEnum
  resolveConflict =
      _$nativeOfflineJourneysRegistryEntryDtoReconciliationEnum_resolveConflict;

  static Serializer<NativeOfflineJourneysRegistryEntryDtoReconciliationEnum>
  get serializer =>
      _$nativeOfflineJourneysRegistryEntryDtoReconciliationEnumSerializer;

  const NativeOfflineJourneysRegistryEntryDtoReconciliationEnum._(String name)
    : super(name);

  static BuiltSet<NativeOfflineJourneysRegistryEntryDtoReconciliationEnum>
  get values => _$nativeOfflineJourneysRegistryEntryDtoReconciliationEnumValues;
  static NativeOfflineJourneysRegistryEntryDtoReconciliationEnum valueOf(
    String name,
  ) => _$nativeOfflineJourneysRegistryEntryDtoReconciliationEnumValueOf(name);
}

class NativeOfflineJourneysRegistryEntryDtoClientTransitionEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'show_field_errors')
  static const NativeOfflineJourneysRegistryEntryDtoClientTransitionEnum
  showFieldErrors =
      _$nativeOfflineJourneysRegistryEntryDtoClientTransitionEnum_showFieldErrors;
  @BuiltValueEnumConst(wireName: r'sign_in_again')
  static const NativeOfflineJourneysRegistryEntryDtoClientTransitionEnum
  signInAgain =
      _$nativeOfflineJourneysRegistryEntryDtoClientTransitionEnum_signInAgain;
  @BuiltValueEnumConst(wireName: r'access_removed')
  static const NativeOfflineJourneysRegistryEntryDtoClientTransitionEnum
  accessRemoved =
      _$nativeOfflineJourneysRegistryEntryDtoClientTransitionEnum_accessRemoved;
  @BuiltValueEnumConst(wireName: r'not_available_for_school')
  static const NativeOfflineJourneysRegistryEntryDtoClientTransitionEnum
  notAvailableForSchool =
      _$nativeOfflineJourneysRegistryEntryDtoClientTransitionEnum_notAvailableForSchool;
  @BuiltValueEnumConst(wireName: r'update_app')
  static const NativeOfflineJourneysRegistryEntryDtoClientTransitionEnum
  updateApp =
      _$nativeOfflineJourneysRegistryEntryDtoClientTransitionEnum_updateApp;
  @BuiltValueEnumConst(wireName: r'provider_wait_and_check_status')
  static const NativeOfflineJourneysRegistryEntryDtoClientTransitionEnum
  providerWaitAndCheckStatus =
      _$nativeOfflineJourneysRegistryEntryDtoClientTransitionEnum_providerWaitAndCheckStatus;
  @BuiltValueEnumConst(wireName: r'review_conflict')
  static const NativeOfflineJourneysRegistryEntryDtoClientTransitionEnum
  reviewConflict =
      _$nativeOfflineJourneysRegistryEntryDtoClientTransitionEnum_reviewConflict;
  @BuiltValueEnumConst(wireName: r'retry_later')
  static const NativeOfflineJourneysRegistryEntryDtoClientTransitionEnum
  retryLater =
      _$nativeOfflineJourneysRegistryEntryDtoClientTransitionEnum_retryLater;
  @BuiltValueEnumConst(wireName: r'check_result')
  static const NativeOfflineJourneysRegistryEntryDtoClientTransitionEnum
  checkResult =
      _$nativeOfflineJourneysRegistryEntryDtoClientTransitionEnum_checkResult;
  @BuiltValueEnumConst(wireName: r'unavailable')
  static const NativeOfflineJourneysRegistryEntryDtoClientTransitionEnum
  unavailable =
      _$nativeOfflineJourneysRegistryEntryDtoClientTransitionEnum_unavailable;

  static Serializer<NativeOfflineJourneysRegistryEntryDtoClientTransitionEnum>
  get serializer =>
      _$nativeOfflineJourneysRegistryEntryDtoClientTransitionEnumSerializer;

  const NativeOfflineJourneysRegistryEntryDtoClientTransitionEnum._(String name)
    : super(name);

  static BuiltSet<NativeOfflineJourneysRegistryEntryDtoClientTransitionEnum>
  get values =>
      _$nativeOfflineJourneysRegistryEntryDtoClientTransitionEnumValues;
  static NativeOfflineJourneysRegistryEntryDtoClientTransitionEnum valueOf(
    String name,
  ) => _$nativeOfflineJourneysRegistryEntryDtoClientTransitionEnumValueOf(name);
}

class NativeOfflineJourneysRegistryEntryDtoDisclosureEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'safe_fields_only')
  static const NativeOfflineJourneysRegistryEntryDtoDisclosureEnum
  safeFieldsOnly =
      _$nativeOfflineJourneysRegistryEntryDtoDisclosureEnum_safeFieldsOnly;
  @BuiltValueEnumConst(wireName: r'non_disclosing')
  static const NativeOfflineJourneysRegistryEntryDtoDisclosureEnum
  nonDisclosing =
      _$nativeOfflineJourneysRegistryEntryDtoDisclosureEnum_nonDisclosing;
  @BuiltValueEnumConst(wireName: r'opaque')
  static const NativeOfflineJourneysRegistryEntryDtoDisclosureEnum opaque =
      _$nativeOfflineJourneysRegistryEntryDtoDisclosureEnum_opaque;

  static Serializer<NativeOfflineJourneysRegistryEntryDtoDisclosureEnum>
  get serializer =>
      _$nativeOfflineJourneysRegistryEntryDtoDisclosureEnumSerializer;

  const NativeOfflineJourneysRegistryEntryDtoDisclosureEnum._(String name)
    : super(name);

  static BuiltSet<NativeOfflineJourneysRegistryEntryDtoDisclosureEnum>
  get values => _$nativeOfflineJourneysRegistryEntryDtoDisclosureEnumValues;
  static NativeOfflineJourneysRegistryEntryDtoDisclosureEnum valueOf(
    String name,
  ) => _$nativeOfflineJourneysRegistryEntryDtoDisclosureEnumValueOf(name);
}
