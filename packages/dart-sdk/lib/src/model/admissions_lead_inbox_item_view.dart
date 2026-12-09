//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_lead_inbox_item_view.g.dart';

/// AdmissionsLeadInboxItemView
///
/// Properties:
/// * [id]
/// * [purpose]
/// * [channel]
/// * [contactName]
/// * [contactValue]
/// * [leadState]
/// * [receivedAt]
/// * [retentionExpiresAt]
/// * [latestDisposition]
@BuiltValue()
abstract class AdmissionsLeadInboxItemView
    implements
        Built<AdmissionsLeadInboxItemView, AdmissionsLeadInboxItemViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'channel')
  String get channel;

  @BuiltValueField(wireName: r'contact_name')
  String get contactName;

  @BuiltValueField(wireName: r'contact_value')
  String get contactValue;

  @BuiltValueField(wireName: r'lead_state')
  AdmissionsLeadInboxItemViewLeadStateEnum get leadState;
  // enum leadStateEnum {  PENDING_FOLLOW_UP,  CONVERTED,  CLOSED,  };

  @BuiltValueField(wireName: r'received_at')
  DateTime get receivedAt;

  @BuiltValueField(wireName: r'retention_expires_at')
  DateTime get retentionExpiresAt;

  @BuiltValueField(wireName: r'latest_disposition')
  AdmissionsLeadInboxItemViewLatestDispositionEnum? get latestDisposition;
  // enum latestDispositionEnum {  CONTACTED,  NO_ANSWER,  PROVIDER_TIMEOUT,  WRONG_RECIPIENT,  OPT_OUT,  APPROVED_FOR_APPLICATION,  NOT_PURSUED,  };

  AdmissionsLeadInboxItemView._();

  factory AdmissionsLeadInboxItemView([
    void updates(AdmissionsLeadInboxItemViewBuilder b),
  ]) = _$AdmissionsLeadInboxItemView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsLeadInboxItemViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsLeadInboxItemView> get serializer =>
      _$AdmissionsLeadInboxItemViewSerializer();
}

class _$AdmissionsLeadInboxItemViewSerializer
    implements PrimitiveSerializer<AdmissionsLeadInboxItemView> {
  @override
  final Iterable<Type> types = const [
    AdmissionsLeadInboxItemView,
    _$AdmissionsLeadInboxItemView,
  ];

  @override
  final String wireName = r'AdmissionsLeadInboxItemView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsLeadInboxItemView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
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
    yield r'contact_name';
    yield serializers.serialize(
      object.contactName,
      specifiedType: const FullType(String),
    );
    yield r'contact_value';
    yield serializers.serialize(
      object.contactValue,
      specifiedType: const FullType(String),
    );
    yield r'lead_state';
    yield serializers.serialize(
      object.leadState,
      specifiedType: const FullType(AdmissionsLeadInboxItemViewLeadStateEnum),
    );
    yield r'received_at';
    yield serializers.serialize(
      object.receivedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'retention_expires_at';
    yield serializers.serialize(
      object.retentionExpiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'latest_disposition';
    yield object.latestDisposition == null
        ? null
        : serializers.serialize(
            object.latestDisposition,
            specifiedType: const FullType.nullable(
              AdmissionsLeadInboxItemViewLatestDispositionEnum,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsLeadInboxItemView object, {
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
    required AdmissionsLeadInboxItemViewBuilder result,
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
        case r'contact_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contactName = valueDes;
          break;
        case r'contact_value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contactValue = valueDes;
          break;
        case r'lead_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AdmissionsLeadInboxItemViewLeadStateEnum,
                    ),
                  )
                  as AdmissionsLeadInboxItemViewLeadStateEnum;
          result.leadState = valueDes;
          break;
        case r'received_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.receivedAt = valueDes;
          break;
        case r'retention_expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.retentionExpiresAt = valueDes;
          break;
        case r'latest_disposition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AdmissionsLeadInboxItemViewLatestDispositionEnum,
                    ),
                  )
                  as AdmissionsLeadInboxItemViewLatestDispositionEnum?;
          if (valueDes == null) continue;
          result.latestDisposition = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsLeadInboxItemView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsLeadInboxItemViewBuilder();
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

class AdmissionsLeadInboxItemViewLeadStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PENDING_FOLLOW_UP')
  static const AdmissionsLeadInboxItemViewLeadStateEnum PENDING_FOLLOW_UP =
      _$admissionsLeadInboxItemViewLeadStateEnum_PENDING_FOLLOW_UP;
  @BuiltValueEnumConst(wireName: r'CONVERTED')
  static const AdmissionsLeadInboxItemViewLeadStateEnum CONVERTED =
      _$admissionsLeadInboxItemViewLeadStateEnum_CONVERTED;
  @BuiltValueEnumConst(wireName: r'CLOSED')
  static const AdmissionsLeadInboxItemViewLeadStateEnum CLOSED =
      _$admissionsLeadInboxItemViewLeadStateEnum_CLOSED;

  static Serializer<AdmissionsLeadInboxItemViewLeadStateEnum> get serializer =>
      _$admissionsLeadInboxItemViewLeadStateEnumSerializer;

  const AdmissionsLeadInboxItemViewLeadStateEnum._(String name) : super(name);

  static BuiltSet<AdmissionsLeadInboxItemViewLeadStateEnum> get values =>
      _$admissionsLeadInboxItemViewLeadStateEnumValues;
  static AdmissionsLeadInboxItemViewLeadStateEnum valueOf(String name) =>
      _$admissionsLeadInboxItemViewLeadStateEnumValueOf(name);
}

class AdmissionsLeadInboxItemViewLatestDispositionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CONTACTED')
  static const AdmissionsLeadInboxItemViewLatestDispositionEnum CONTACTED =
      _$admissionsLeadInboxItemViewLatestDispositionEnum_CONTACTED;
  @BuiltValueEnumConst(wireName: r'NO_ANSWER')
  static const AdmissionsLeadInboxItemViewLatestDispositionEnum NO_ANSWER =
      _$admissionsLeadInboxItemViewLatestDispositionEnum_NO_ANSWER;
  @BuiltValueEnumConst(wireName: r'PROVIDER_TIMEOUT')
  static const AdmissionsLeadInboxItemViewLatestDispositionEnum
  PROVIDER_TIMEOUT =
      _$admissionsLeadInboxItemViewLatestDispositionEnum_PROVIDER_TIMEOUT;
  @BuiltValueEnumConst(wireName: r'WRONG_RECIPIENT')
  static const AdmissionsLeadInboxItemViewLatestDispositionEnum
  WRONG_RECIPIENT =
      _$admissionsLeadInboxItemViewLatestDispositionEnum_WRONG_RECIPIENT;
  @BuiltValueEnumConst(wireName: r'OPT_OUT')
  static const AdmissionsLeadInboxItemViewLatestDispositionEnum OPT_OUT =
      _$admissionsLeadInboxItemViewLatestDispositionEnum_OPT_OUT;
  @BuiltValueEnumConst(wireName: r'APPROVED_FOR_APPLICATION')
  static const AdmissionsLeadInboxItemViewLatestDispositionEnum
  APPROVED_FOR_APPLICATION =
      _$admissionsLeadInboxItemViewLatestDispositionEnum_APPROVED_FOR_APPLICATION;
  @BuiltValueEnumConst(wireName: r'NOT_PURSUED')
  static const AdmissionsLeadInboxItemViewLatestDispositionEnum NOT_PURSUED =
      _$admissionsLeadInboxItemViewLatestDispositionEnum_NOT_PURSUED;

  static Serializer<AdmissionsLeadInboxItemViewLatestDispositionEnum>
  get serializer =>
      _$admissionsLeadInboxItemViewLatestDispositionEnumSerializer;

  const AdmissionsLeadInboxItemViewLatestDispositionEnum._(String name)
    : super(name);

  static BuiltSet<AdmissionsLeadInboxItemViewLatestDispositionEnum>
  get values => _$admissionsLeadInboxItemViewLatestDispositionEnumValues;
  static AdmissionsLeadInboxItemViewLatestDispositionEnum valueOf(
    String name,
  ) => _$admissionsLeadInboxItemViewLatestDispositionEnumValueOf(name);
}
