//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_incident_item_dto.g.dart';

/// PrivacyIncidentItemDto
///
/// Properties:
/// * [intentId]
/// * [item]
/// * [status]
/// * [exceptionRef] - Required reference for LAWFULLY_EXCEPTED
/// * [baseVersion]
@BuiltValue()
abstract class PrivacyIncidentItemDto
    implements Built<PrivacyIncidentItemDto, PrivacyIncidentItemDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'item')
  PrivacyIncidentItemDtoItemEnum get item;
  // enum itemEnum {  clock_origin,  scope,  evidence_integrity,  threshold_deadline,  recipients_content,  provider_dependency,  recovery,  exercise,  };

  @BuiltValueField(wireName: r'status')
  PrivacyIncidentItemDtoStatusEnum get status;
  // enum statusEnum {  UNRESOLVED,  CHANGED,  RESOLVED,  LAWFULLY_EXCEPTED,  };

  /// Required reference for LAWFULLY_EXCEPTED
  @BuiltValueField(wireName: r'exception_ref')
  String? get exceptionRef;

  @BuiltValueField(wireName: r'baseVersion')
  num get baseVersion;

  PrivacyIncidentItemDto._();

  factory PrivacyIncidentItemDto([
    void updates(PrivacyIncidentItemDtoBuilder b),
  ]) = _$PrivacyIncidentItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyIncidentItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyIncidentItemDto> get serializer =>
      _$PrivacyIncidentItemDtoSerializer();
}

class _$PrivacyIncidentItemDtoSerializer
    implements PrimitiveSerializer<PrivacyIncidentItemDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyIncidentItemDto,
    _$PrivacyIncidentItemDto,
  ];

  @override
  final String wireName = r'PrivacyIncidentItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyIncidentItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'item';
    yield serializers.serialize(
      object.item,
      specifiedType: const FullType(PrivacyIncidentItemDtoItemEnum),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(PrivacyIncidentItemDtoStatusEnum),
    );
    if (object.exceptionRef != null) {
      yield r'exception_ref';
      yield serializers.serialize(
        object.exceptionRef,
        specifiedType: const FullType(String),
      );
    }
    yield r'baseVersion';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyIncidentItemDto object, {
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
    required PrivacyIncidentItemDtoBuilder result,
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
        case r'item':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyIncidentItemDtoItemEnum,
                    ),
                  )
                  as PrivacyIncidentItemDtoItemEnum;
          result.item = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyIncidentItemDtoStatusEnum,
                    ),
                  )
                  as PrivacyIncidentItemDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'exception_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.exceptionRef = valueDes;
          break;
        case r'baseVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyIncidentItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyIncidentItemDtoBuilder();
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

class PrivacyIncidentItemDtoItemEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'clock_origin')
  static const PrivacyIncidentItemDtoItemEnum clockOrigin =
      _$privacyIncidentItemDtoItemEnum_clockOrigin;
  @BuiltValueEnumConst(wireName: r'scope')
  static const PrivacyIncidentItemDtoItemEnum scope =
      _$privacyIncidentItemDtoItemEnum_scope;
  @BuiltValueEnumConst(wireName: r'evidence_integrity')
  static const PrivacyIncidentItemDtoItemEnum evidenceIntegrity =
      _$privacyIncidentItemDtoItemEnum_evidenceIntegrity;
  @BuiltValueEnumConst(wireName: r'threshold_deadline')
  static const PrivacyIncidentItemDtoItemEnum thresholdDeadline =
      _$privacyIncidentItemDtoItemEnum_thresholdDeadline;
  @BuiltValueEnumConst(wireName: r'recipients_content')
  static const PrivacyIncidentItemDtoItemEnum recipientsContent =
      _$privacyIncidentItemDtoItemEnum_recipientsContent;
  @BuiltValueEnumConst(wireName: r'provider_dependency')
  static const PrivacyIncidentItemDtoItemEnum providerDependency =
      _$privacyIncidentItemDtoItemEnum_providerDependency;
  @BuiltValueEnumConst(wireName: r'recovery')
  static const PrivacyIncidentItemDtoItemEnum recovery =
      _$privacyIncidentItemDtoItemEnum_recovery;
  @BuiltValueEnumConst(wireName: r'exercise')
  static const PrivacyIncidentItemDtoItemEnum exercise =
      _$privacyIncidentItemDtoItemEnum_exercise;

  static Serializer<PrivacyIncidentItemDtoItemEnum> get serializer =>
      _$privacyIncidentItemDtoItemEnumSerializer;

  const PrivacyIncidentItemDtoItemEnum._(String name) : super(name);

  static BuiltSet<PrivacyIncidentItemDtoItemEnum> get values =>
      _$privacyIncidentItemDtoItemEnumValues;
  static PrivacyIncidentItemDtoItemEnum valueOf(String name) =>
      _$privacyIncidentItemDtoItemEnumValueOf(name);
}

class PrivacyIncidentItemDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'UNRESOLVED')
  static const PrivacyIncidentItemDtoStatusEnum UNRESOLVED =
      _$privacyIncidentItemDtoStatusEnum_UNRESOLVED;
  @BuiltValueEnumConst(wireName: r'CHANGED')
  static const PrivacyIncidentItemDtoStatusEnum CHANGED =
      _$privacyIncidentItemDtoStatusEnum_CHANGED;
  @BuiltValueEnumConst(wireName: r'RESOLVED')
  static const PrivacyIncidentItemDtoStatusEnum RESOLVED =
      _$privacyIncidentItemDtoStatusEnum_RESOLVED;
  @BuiltValueEnumConst(wireName: r'LAWFULLY_EXCEPTED')
  static const PrivacyIncidentItemDtoStatusEnum LAWFULLY_EXCEPTED =
      _$privacyIncidentItemDtoStatusEnum_LAWFULLY_EXCEPTED;

  static Serializer<PrivacyIncidentItemDtoStatusEnum> get serializer =>
      _$privacyIncidentItemDtoStatusEnumSerializer;

  const PrivacyIncidentItemDtoStatusEnum._(String name) : super(name);

  static BuiltSet<PrivacyIncidentItemDtoStatusEnum> get values =>
      _$privacyIncidentItemDtoStatusEnumValues;
  static PrivacyIncidentItemDtoStatusEnum valueOf(String name) =>
      _$privacyIncidentItemDtoStatusEnumValueOf(name);
}
