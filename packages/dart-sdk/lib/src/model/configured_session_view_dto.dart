//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'configured_session_view_dto.g.dart';

/// ConfiguredSessionViewDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [cohortId]
/// * [sessionDate]
/// * [configuredSessionId]
/// * [policyVersionId]
/// * [rosterVersion]
/// * [status]
/// * [openedAt]
@BuiltValue()
abstract class ConfiguredSessionViewDto
    implements
        Built<ConfiguredSessionViewDto, ConfiguredSessionViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'cohort_id')
  String get cohortId;

  @BuiltValueField(wireName: r'session_date')
  String get sessionDate;

  @BuiltValueField(wireName: r'configured_session_id')
  String get configuredSessionId;

  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  @BuiltValueField(wireName: r'roster_version')
  num get rosterVersion;

  @BuiltValueField(wireName: r'status')
  ConfiguredSessionViewDtoStatusEnum get status;
  // enum statusEnum {  open,  committed,  };

  @BuiltValueField(wireName: r'opened_at')
  DateTime get openedAt;

  ConfiguredSessionViewDto._();

  factory ConfiguredSessionViewDto([
    void updates(ConfiguredSessionViewDtoBuilder b),
  ]) = _$ConfiguredSessionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConfiguredSessionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConfiguredSessionViewDto> get serializer =>
      _$ConfiguredSessionViewDtoSerializer();
}

class _$ConfiguredSessionViewDtoSerializer
    implements PrimitiveSerializer<ConfiguredSessionViewDto> {
  @override
  final Iterable<Type> types = const [
    ConfiguredSessionViewDto,
    _$ConfiguredSessionViewDto,
  ];

  @override
  final String wireName = r'ConfiguredSessionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConfiguredSessionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'cohort_id';
    yield serializers.serialize(
      object.cohortId,
      specifiedType: const FullType(String),
    );
    yield r'session_date';
    yield serializers.serialize(
      object.sessionDate,
      specifiedType: const FullType(String),
    );
    yield r'configured_session_id';
    yield serializers.serialize(
      object.configuredSessionId,
      specifiedType: const FullType(String),
    );
    yield r'policy_version_id';
    yield serializers.serialize(
      object.policyVersionId,
      specifiedType: const FullType(String),
    );
    yield r'roster_version';
    yield serializers.serialize(
      object.rosterVersion,
      specifiedType: const FullType(num),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(ConfiguredSessionViewDtoStatusEnum),
    );
    yield r'opened_at';
    yield serializers.serialize(
      object.openedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConfiguredSessionViewDto object, {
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
    required ConfiguredSessionViewDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'cohort_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortId = valueDes;
          break;
        case r'session_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sessionDate = valueDes;
          break;
        case r'configured_session_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.configuredSessionId = valueDes;
          break;
        case r'policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyVersionId = valueDes;
          break;
        case r'roster_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.rosterVersion = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ConfiguredSessionViewDtoStatusEnum,
                    ),
                  )
                  as ConfiguredSessionViewDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'opened_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.openedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConfiguredSessionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConfiguredSessionViewDtoBuilder();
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

class ConfiguredSessionViewDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'open')
  static const ConfiguredSessionViewDtoStatusEnum open =
      _$configuredSessionViewDtoStatusEnum_open;
  @BuiltValueEnumConst(wireName: r'committed')
  static const ConfiguredSessionViewDtoStatusEnum committed =
      _$configuredSessionViewDtoStatusEnum_committed;

  static Serializer<ConfiguredSessionViewDtoStatusEnum> get serializer =>
      _$configuredSessionViewDtoStatusEnumSerializer;

  const ConfiguredSessionViewDtoStatusEnum._(String name) : super(name);

  static BuiltSet<ConfiguredSessionViewDtoStatusEnum> get values =>
      _$configuredSessionViewDtoStatusEnumValues;
  static ConfiguredSessionViewDtoStatusEnum valueOf(String name) =>
      _$configuredSessionViewDtoStatusEnumValueOf(name);
}
