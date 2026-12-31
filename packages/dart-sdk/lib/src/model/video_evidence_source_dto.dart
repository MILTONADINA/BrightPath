//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'video_evidence_source_dto.g.dart';

/// VideoEvidenceSourceDto
///
/// Properties:
/// * [intentId] - The caller intent (FR-016)
/// * [sourceRef]
/// * [sourceVersion]
/// * [publicationVersion]
/// * [provenanceRef]
/// * [reason]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [supersedesId]
/// * [operation]
/// * [providerRef]
/// * [accountRef]
/// * [countryCode]
/// * [agePolicyRef]
/// * [privacyEvidenceRef]
/// * [accessibilityEvidenceRef]
/// * [custodyRef]
/// * [webhookReconciliationRef]
/// * [outageRef]
/// * [residencyRetentionRef]
/// * [costOwnerRef]
/// * [killSwitchRef]
/// * [killSwitchTripped]
@BuiltValue()
abstract class VideoEvidenceSourceDto
    implements Built<VideoEvidenceSourceDto, VideoEvidenceSourceDtoBuilder> {
  /// The caller intent (FR-016)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'sourceRef')
  String get sourceRef;

  @BuiltValueField(wireName: r'sourceVersion')
  num get sourceVersion;

  @BuiltValueField(wireName: r'publicationVersion')
  num get publicationVersion;

  @BuiltValueField(wireName: r'provenanceRef')
  String get provenanceRef;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'effectiveFrom')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effectiveTo')
  DateTime get effectiveTo;

  @BuiltValueField(wireName: r'supersedesId')
  JsonObject? get supersedesId;

  @BuiltValueField(wireName: r'operation')
  VideoEvidenceSourceDtoOperationEnum get operation;
  // enum operationEnum {  schedule,  join,  record,  };

  @BuiltValueField(wireName: r'providerRef')
  String? get providerRef;

  @BuiltValueField(wireName: r'accountRef')
  String? get accountRef;

  @BuiltValueField(wireName: r'countryCode')
  String? get countryCode;

  @BuiltValueField(wireName: r'agePolicyRef')
  String? get agePolicyRef;

  @BuiltValueField(wireName: r'privacyEvidenceRef')
  String? get privacyEvidenceRef;

  @BuiltValueField(wireName: r'accessibilityEvidenceRef')
  String? get accessibilityEvidenceRef;

  @BuiltValueField(wireName: r'custodyRef')
  String? get custodyRef;

  @BuiltValueField(wireName: r'webhookReconciliationRef')
  String? get webhookReconciliationRef;

  @BuiltValueField(wireName: r'outageRef')
  String? get outageRef;

  @BuiltValueField(wireName: r'residencyRetentionRef')
  String? get residencyRetentionRef;

  @BuiltValueField(wireName: r'costOwnerRef')
  String? get costOwnerRef;

  @BuiltValueField(wireName: r'killSwitchRef')
  String? get killSwitchRef;

  @BuiltValueField(wireName: r'killSwitchTripped')
  bool get killSwitchTripped;

  VideoEvidenceSourceDto._();

  factory VideoEvidenceSourceDto(
          [void updates(VideoEvidenceSourceDtoBuilder b)]) =
      _$VideoEvidenceSourceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(VideoEvidenceSourceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<VideoEvidenceSourceDto> get serializer =>
      _$VideoEvidenceSourceDtoSerializer();
}

class _$VideoEvidenceSourceDtoSerializer
    implements PrimitiveSerializer<VideoEvidenceSourceDto> {
  @override
  final Iterable<Type> types = const [
    VideoEvidenceSourceDto,
    _$VideoEvidenceSourceDto
  ];

  @override
  final String wireName = r'VideoEvidenceSourceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    VideoEvidenceSourceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'sourceRef';
    yield serializers.serialize(
      object.sourceRef,
      specifiedType: const FullType(String),
    );
    yield r'sourceVersion';
    yield serializers.serialize(
      object.sourceVersion,
      specifiedType: const FullType(num),
    );
    yield r'publicationVersion';
    yield serializers.serialize(
      object.publicationVersion,
      specifiedType: const FullType(num),
    );
    yield r'provenanceRef';
    yield serializers.serialize(
      object.provenanceRef,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'effectiveFrom';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effectiveTo';
    yield serializers.serialize(
      object.effectiveTo,
      specifiedType: const FullType(DateTime),
    );
    if (object.supersedesId != null) {
      yield r'supersedesId';
      yield serializers.serialize(
        object.supersedesId,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    yield r'operation';
    yield serializers.serialize(
      object.operation,
      specifiedType: const FullType(VideoEvidenceSourceDtoOperationEnum),
    );
    if (object.providerRef != null) {
      yield r'providerRef';
      yield serializers.serialize(
        object.providerRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.accountRef != null) {
      yield r'accountRef';
      yield serializers.serialize(
        object.accountRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.countryCode != null) {
      yield r'countryCode';
      yield serializers.serialize(
        object.countryCode,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.agePolicyRef != null) {
      yield r'agePolicyRef';
      yield serializers.serialize(
        object.agePolicyRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.privacyEvidenceRef != null) {
      yield r'privacyEvidenceRef';
      yield serializers.serialize(
        object.privacyEvidenceRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.accessibilityEvidenceRef != null) {
      yield r'accessibilityEvidenceRef';
      yield serializers.serialize(
        object.accessibilityEvidenceRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.custodyRef != null) {
      yield r'custodyRef';
      yield serializers.serialize(
        object.custodyRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.webhookReconciliationRef != null) {
      yield r'webhookReconciliationRef';
      yield serializers.serialize(
        object.webhookReconciliationRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.outageRef != null) {
      yield r'outageRef';
      yield serializers.serialize(
        object.outageRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.residencyRetentionRef != null) {
      yield r'residencyRetentionRef';
      yield serializers.serialize(
        object.residencyRetentionRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.costOwnerRef != null) {
      yield r'costOwnerRef';
      yield serializers.serialize(
        object.costOwnerRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.killSwitchRef != null) {
      yield r'killSwitchRef';
      yield serializers.serialize(
        object.killSwitchRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'killSwitchTripped';
    yield serializers.serialize(
      object.killSwitchTripped,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    VideoEvidenceSourceDto object, {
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
    required VideoEvidenceSourceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'sourceRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sourceRef = valueDes;
          break;
        case r'sourceVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.sourceVersion = valueDes;
          break;
        case r'publicationVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.publicationVersion = valueDes;
          break;
        case r'provenanceRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.provenanceRef = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'effectiveFrom':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effectiveTo':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveTo = valueDes;
          break;
        case r'supersedesId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
          break;
        case r'operation':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(VideoEvidenceSourceDtoOperationEnum),
          ) as VideoEvidenceSourceDtoOperationEnum;
          result.operation = valueDes;
          break;
        case r'providerRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.providerRef = valueDes;
          break;
        case r'accountRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.accountRef = valueDes;
          break;
        case r'countryCode':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.countryCode = valueDes;
          break;
        case r'agePolicyRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.agePolicyRef = valueDes;
          break;
        case r'privacyEvidenceRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.privacyEvidenceRef = valueDes;
          break;
        case r'accessibilityEvidenceRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.accessibilityEvidenceRef = valueDes;
          break;
        case r'custodyRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.custodyRef = valueDes;
          break;
        case r'webhookReconciliationRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.webhookReconciliationRef = valueDes;
          break;
        case r'outageRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.outageRef = valueDes;
          break;
        case r'residencyRetentionRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.residencyRetentionRef = valueDes;
          break;
        case r'costOwnerRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.costOwnerRef = valueDes;
          break;
        case r'killSwitchRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.killSwitchRef = valueDes;
          break;
        case r'killSwitchTripped':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.killSwitchTripped = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  VideoEvidenceSourceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = VideoEvidenceSourceDtoBuilder();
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

class VideoEvidenceSourceDtoOperationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'schedule')
  static const VideoEvidenceSourceDtoOperationEnum schedule =
      _$videoEvidenceSourceDtoOperationEnum_schedule;
  @BuiltValueEnumConst(wireName: r'join')
  static const VideoEvidenceSourceDtoOperationEnum join =
      _$videoEvidenceSourceDtoOperationEnum_join;
  @BuiltValueEnumConst(wireName: r'record')
  static const VideoEvidenceSourceDtoOperationEnum record =
      _$videoEvidenceSourceDtoOperationEnum_record;

  static Serializer<VideoEvidenceSourceDtoOperationEnum> get serializer =>
      _$videoEvidenceSourceDtoOperationEnumSerializer;

  const VideoEvidenceSourceDtoOperationEnum._(String name) : super(name);

  static BuiltSet<VideoEvidenceSourceDtoOperationEnum> get values =>
      _$videoEvidenceSourceDtoOperationEnumValues;
  static VideoEvidenceSourceDtoOperationEnum valueOf(String name) =>
      _$videoEvidenceSourceDtoOperationEnumValueOf(name);
}
