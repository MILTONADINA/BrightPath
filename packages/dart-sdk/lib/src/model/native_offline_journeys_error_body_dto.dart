//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'native_offline_journeys_error_body_dto.g.dart';

/// NativeOfflineJourneysErrorBodyDto
///
/// Properties:
/// * [code]
/// * [message] - Redacted, safe human-readable message
/// * [messageKey]
/// * [correlationId] - Support lookup id; also the X-Request-Id
/// * [envelopeVersion]
/// * [retryable]
/// * [retryability]
/// * [reconciliation]
/// * [clientTransition]
/// * [details] - Typed details allowlisted by the registry entry
/// * [errors] - Safe validation field paths (VALIDATION.FAILED only)
@BuiltValue()
abstract class NativeOfflineJourneysErrorBodyDto
    implements
        Built<
          NativeOfflineJourneysErrorBodyDto,
          NativeOfflineJourneysErrorBodyDtoBuilder
        > {
  @BuiltValueField(wireName: r'code')
  String get code;

  /// Redacted, safe human-readable message
  @BuiltValueField(wireName: r'message')
  String get message;

  @BuiltValueField(wireName: r'message_key')
  String get messageKey;

  /// Support lookup id; also the X-Request-Id
  @BuiltValueField(wireName: r'correlation_id')
  String get correlationId;

  @BuiltValueField(wireName: r'envelope_version')
  num get envelopeVersion;

  @BuiltValueField(wireName: r'retryable')
  bool get retryable;

  @BuiltValueField(wireName: r'retryability')
  NativeOfflineJourneysErrorBodyDtoRetryabilityEnum get retryability;
  // enum retryabilityEnum {  never,  after_user_action,  after_retry_after,  with_backoff,  reconcile_first,  };

  @BuiltValueField(wireName: r'reconciliation')
  NativeOfflineJourneysErrorBodyDtoReconciliationEnum get reconciliation;
  // enum reconciliationEnum {  none,  replay_same_intent,  read_status_by_intent,  resolve_conflict,  };

  @BuiltValueField(wireName: r'client_transition')
  NativeOfflineJourneysErrorBodyDtoClientTransitionEnum get clientTransition;
  // enum clientTransitionEnum {  show_field_errors,  sign_in_again,  access_removed,  not_available_for_school,  update_app,  provider_wait_and_check_status,  review_conflict,  retry_later,  check_result,  unavailable,  };

  /// Typed details allowlisted by the registry entry
  @BuiltValueField(wireName: r'details')
  BuiltMap<String, JsonObject?>? get details;

  /// Safe validation field paths (VALIDATION.FAILED only)
  @BuiltValueField(wireName: r'errors')
  BuiltMap<String, JsonObject?>? get errors;

  NativeOfflineJourneysErrorBodyDto._();

  factory NativeOfflineJourneysErrorBodyDto([
    void updates(NativeOfflineJourneysErrorBodyDtoBuilder b),
  ]) = _$NativeOfflineJourneysErrorBodyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(NativeOfflineJourneysErrorBodyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NativeOfflineJourneysErrorBodyDto> get serializer =>
      _$NativeOfflineJourneysErrorBodyDtoSerializer();
}

class _$NativeOfflineJourneysErrorBodyDtoSerializer
    implements PrimitiveSerializer<NativeOfflineJourneysErrorBodyDto> {
  @override
  final Iterable<Type> types = const [
    NativeOfflineJourneysErrorBodyDto,
    _$NativeOfflineJourneysErrorBodyDto,
  ];

  @override
  final String wireName = r'NativeOfflineJourneysErrorBodyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NativeOfflineJourneysErrorBodyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(String),
    );
    yield r'message_key';
    yield serializers.serialize(
      object.messageKey,
      specifiedType: const FullType(String),
    );
    yield r'correlation_id';
    yield serializers.serialize(
      object.correlationId,
      specifiedType: const FullType(String),
    );
    yield r'envelope_version';
    yield serializers.serialize(
      object.envelopeVersion,
      specifiedType: const FullType(num),
    );
    yield r'retryable';
    yield serializers.serialize(
      object.retryable,
      specifiedType: const FullType(bool),
    );
    yield r'retryability';
    yield serializers.serialize(
      object.retryability,
      specifiedType: const FullType(
        NativeOfflineJourneysErrorBodyDtoRetryabilityEnum,
      ),
    );
    yield r'reconciliation';
    yield serializers.serialize(
      object.reconciliation,
      specifiedType: const FullType(
        NativeOfflineJourneysErrorBodyDtoReconciliationEnum,
      ),
    );
    yield r'client_transition';
    yield serializers.serialize(
      object.clientTransition,
      specifiedType: const FullType(
        NativeOfflineJourneysErrorBodyDtoClientTransitionEnum,
      ),
    );
    if (object.details != null) {
      yield r'details';
      yield serializers.serialize(
        object.details,
        specifiedType: const FullType(BuiltMap, [
          FullType(String),
          FullType.nullable(JsonObject),
        ]),
      );
    }
    if (object.errors != null) {
      yield r'errors';
      yield serializers.serialize(
        object.errors,
        specifiedType: const FullType(BuiltMap, [
          FullType(String),
          FullType.nullable(JsonObject),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    NativeOfflineJourneysErrorBodyDto object, {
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
    required NativeOfflineJourneysErrorBodyDtoBuilder result,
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
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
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
        case r'correlation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.correlationId = valueDes;
          break;
        case r'envelope_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.envelopeVersion = valueDes;
          break;
        case r'retryable':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.retryable = valueDes;
          break;
        case r'retryability':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      NativeOfflineJourneysErrorBodyDtoRetryabilityEnum,
                    ),
                  )
                  as NativeOfflineJourneysErrorBodyDtoRetryabilityEnum;
          result.retryability = valueDes;
          break;
        case r'reconciliation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      NativeOfflineJourneysErrorBodyDtoReconciliationEnum,
                    ),
                  )
                  as NativeOfflineJourneysErrorBodyDtoReconciliationEnum;
          result.reconciliation = valueDes;
          break;
        case r'client_transition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      NativeOfflineJourneysErrorBodyDtoClientTransitionEnum,
                    ),
                  )
                  as NativeOfflineJourneysErrorBodyDtoClientTransitionEnum;
          result.clientTransition = valueDes;
          break;
        case r'details':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.details.replace(valueDes);
          break;
        case r'errors':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.errors.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  NativeOfflineJourneysErrorBodyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NativeOfflineJourneysErrorBodyDtoBuilder();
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

class NativeOfflineJourneysErrorBodyDtoRetryabilityEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'never')
  static const NativeOfflineJourneysErrorBodyDtoRetryabilityEnum never =
      _$nativeOfflineJourneysErrorBodyDtoRetryabilityEnum_never;
  @BuiltValueEnumConst(wireName: r'after_user_action')
  static const NativeOfflineJourneysErrorBodyDtoRetryabilityEnum
  afterUserAction =
      _$nativeOfflineJourneysErrorBodyDtoRetryabilityEnum_afterUserAction;
  @BuiltValueEnumConst(wireName: r'after_retry_after')
  static const NativeOfflineJourneysErrorBodyDtoRetryabilityEnum
  afterRetryAfter =
      _$nativeOfflineJourneysErrorBodyDtoRetryabilityEnum_afterRetryAfter;
  @BuiltValueEnumConst(wireName: r'with_backoff')
  static const NativeOfflineJourneysErrorBodyDtoRetryabilityEnum withBackoff =
      _$nativeOfflineJourneysErrorBodyDtoRetryabilityEnum_withBackoff;
  @BuiltValueEnumConst(wireName: r'reconcile_first')
  static const NativeOfflineJourneysErrorBodyDtoRetryabilityEnum
  reconcileFirst =
      _$nativeOfflineJourneysErrorBodyDtoRetryabilityEnum_reconcileFirst;

  static Serializer<NativeOfflineJourneysErrorBodyDtoRetryabilityEnum>
  get serializer =>
      _$nativeOfflineJourneysErrorBodyDtoRetryabilityEnumSerializer;

  const NativeOfflineJourneysErrorBodyDtoRetryabilityEnum._(String name)
    : super(name);

  static BuiltSet<NativeOfflineJourneysErrorBodyDtoRetryabilityEnum>
  get values => _$nativeOfflineJourneysErrorBodyDtoRetryabilityEnumValues;
  static NativeOfflineJourneysErrorBodyDtoRetryabilityEnum valueOf(
    String name,
  ) => _$nativeOfflineJourneysErrorBodyDtoRetryabilityEnumValueOf(name);
}

class NativeOfflineJourneysErrorBodyDtoReconciliationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'none')
  static const NativeOfflineJourneysErrorBodyDtoReconciliationEnum none =
      _$nativeOfflineJourneysErrorBodyDtoReconciliationEnum_none;
  @BuiltValueEnumConst(wireName: r'replay_same_intent')
  static const NativeOfflineJourneysErrorBodyDtoReconciliationEnum
  replaySameIntent =
      _$nativeOfflineJourneysErrorBodyDtoReconciliationEnum_replaySameIntent;
  @BuiltValueEnumConst(wireName: r'read_status_by_intent')
  static const NativeOfflineJourneysErrorBodyDtoReconciliationEnum
  readStatusByIntent =
      _$nativeOfflineJourneysErrorBodyDtoReconciliationEnum_readStatusByIntent;
  @BuiltValueEnumConst(wireName: r'resolve_conflict')
  static const NativeOfflineJourneysErrorBodyDtoReconciliationEnum
  resolveConflict =
      _$nativeOfflineJourneysErrorBodyDtoReconciliationEnum_resolveConflict;

  static Serializer<NativeOfflineJourneysErrorBodyDtoReconciliationEnum>
  get serializer =>
      _$nativeOfflineJourneysErrorBodyDtoReconciliationEnumSerializer;

  const NativeOfflineJourneysErrorBodyDtoReconciliationEnum._(String name)
    : super(name);

  static BuiltSet<NativeOfflineJourneysErrorBodyDtoReconciliationEnum>
  get values => _$nativeOfflineJourneysErrorBodyDtoReconciliationEnumValues;
  static NativeOfflineJourneysErrorBodyDtoReconciliationEnum valueOf(
    String name,
  ) => _$nativeOfflineJourneysErrorBodyDtoReconciliationEnumValueOf(name);
}

class NativeOfflineJourneysErrorBodyDtoClientTransitionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'show_field_errors')
  static const NativeOfflineJourneysErrorBodyDtoClientTransitionEnum
  showFieldErrors =
      _$nativeOfflineJourneysErrorBodyDtoClientTransitionEnum_showFieldErrors;
  @BuiltValueEnumConst(wireName: r'sign_in_again')
  static const NativeOfflineJourneysErrorBodyDtoClientTransitionEnum
  signInAgain =
      _$nativeOfflineJourneysErrorBodyDtoClientTransitionEnum_signInAgain;
  @BuiltValueEnumConst(wireName: r'access_removed')
  static const NativeOfflineJourneysErrorBodyDtoClientTransitionEnum
  accessRemoved =
      _$nativeOfflineJourneysErrorBodyDtoClientTransitionEnum_accessRemoved;
  @BuiltValueEnumConst(wireName: r'not_available_for_school')
  static const NativeOfflineJourneysErrorBodyDtoClientTransitionEnum
  notAvailableForSchool =
      _$nativeOfflineJourneysErrorBodyDtoClientTransitionEnum_notAvailableForSchool;
  @BuiltValueEnumConst(wireName: r'update_app')
  static const NativeOfflineJourneysErrorBodyDtoClientTransitionEnum updateApp =
      _$nativeOfflineJourneysErrorBodyDtoClientTransitionEnum_updateApp;
  @BuiltValueEnumConst(wireName: r'provider_wait_and_check_status')
  static const NativeOfflineJourneysErrorBodyDtoClientTransitionEnum
  providerWaitAndCheckStatus =
      _$nativeOfflineJourneysErrorBodyDtoClientTransitionEnum_providerWaitAndCheckStatus;
  @BuiltValueEnumConst(wireName: r'review_conflict')
  static const NativeOfflineJourneysErrorBodyDtoClientTransitionEnum
  reviewConflict =
      _$nativeOfflineJourneysErrorBodyDtoClientTransitionEnum_reviewConflict;
  @BuiltValueEnumConst(wireName: r'retry_later')
  static const NativeOfflineJourneysErrorBodyDtoClientTransitionEnum
  retryLater =
      _$nativeOfflineJourneysErrorBodyDtoClientTransitionEnum_retryLater;
  @BuiltValueEnumConst(wireName: r'check_result')
  static const NativeOfflineJourneysErrorBodyDtoClientTransitionEnum
  checkResult =
      _$nativeOfflineJourneysErrorBodyDtoClientTransitionEnum_checkResult;
  @BuiltValueEnumConst(wireName: r'unavailable')
  static const NativeOfflineJourneysErrorBodyDtoClientTransitionEnum
  unavailable =
      _$nativeOfflineJourneysErrorBodyDtoClientTransitionEnum_unavailable;

  static Serializer<NativeOfflineJourneysErrorBodyDtoClientTransitionEnum>
  get serializer =>
      _$nativeOfflineJourneysErrorBodyDtoClientTransitionEnumSerializer;

  const NativeOfflineJourneysErrorBodyDtoClientTransitionEnum._(String name)
    : super(name);

  static BuiltSet<NativeOfflineJourneysErrorBodyDtoClientTransitionEnum>
  get values => _$nativeOfflineJourneysErrorBodyDtoClientTransitionEnumValues;
  static NativeOfflineJourneysErrorBodyDtoClientTransitionEnum valueOf(
    String name,
  ) => _$nativeOfflineJourneysErrorBodyDtoClientTransitionEnumValueOf(name);
}
