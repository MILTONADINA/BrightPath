//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/alumni_event_ops_disclosure_permissions_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_ops_attendance_response_dto.g.dart';

/// AlumniEventOpsAttendanceResponseDto
///
/// Properties:
/// * [id]
/// * [eventId]
/// * [eventVersion]
/// * [checkInId] - Check-in evidence the decision rests on
/// * [outcome]
/// * [reason]
/// * [version] - Decision version (history retained as earlier versions)
/// * [supersedesVersion] - Version this decision supersedes, if any
/// * [derivedPermissions]
@BuiltValue()
abstract class AlumniEventOpsAttendanceResponseDto
    implements
        Built<
          AlumniEventOpsAttendanceResponseDto,
          AlumniEventOpsAttendanceResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'event_id')
  String get eventId;

  @BuiltValueField(wireName: r'event_version')
  num get eventVersion;

  /// Check-in evidence the decision rests on
  @BuiltValueField(wireName: r'check_in_id')
  String get checkInId;

  @BuiltValueField(wireName: r'outcome')
  AlumniEventOpsAttendanceResponseDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  PRESENT,  ABSENT,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Decision version (history retained as earlier versions)
  @BuiltValueField(wireName: r'version')
  num get version;

  /// Version this decision supersedes, if any
  @BuiltValueField(wireName: r'supersedes_version')
  num? get supersedesVersion;

  @BuiltValueField(wireName: r'derived_permissions')
  AlumniEventOpsDisclosurePermissionsDto get derivedPermissions;

  AlumniEventOpsAttendanceResponseDto._();

  factory AlumniEventOpsAttendanceResponseDto([
    void updates(AlumniEventOpsAttendanceResponseDtoBuilder b),
  ]) = _$AlumniEventOpsAttendanceResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventOpsAttendanceResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventOpsAttendanceResponseDto> get serializer =>
      _$AlumniEventOpsAttendanceResponseDtoSerializer();
}

class _$AlumniEventOpsAttendanceResponseDtoSerializer
    implements PrimitiveSerializer<AlumniEventOpsAttendanceResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventOpsAttendanceResponseDto,
    _$AlumniEventOpsAttendanceResponseDto,
  ];

  @override
  final String wireName = r'AlumniEventOpsAttendanceResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventOpsAttendanceResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'event_id';
    yield serializers.serialize(
      object.eventId,
      specifiedType: const FullType(String),
    );
    yield r'event_version';
    yield serializers.serialize(
      object.eventVersion,
      specifiedType: const FullType(num),
    );
    yield r'check_in_id';
    yield serializers.serialize(
      object.checkInId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(
        AlumniEventOpsAttendanceResponseDtoOutcomeEnum,
      ),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'supersedes_version';
    yield object.supersedesVersion == null
        ? null
        : serializers.serialize(
            object.supersedesVersion,
            specifiedType: const FullType.nullable(num),
          );
    yield r'derived_permissions';
    yield serializers.serialize(
      object.derivedPermissions,
      specifiedType: const FullType(AlumniEventOpsDisclosurePermissionsDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventOpsAttendanceResponseDto object, {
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
    required AlumniEventOpsAttendanceResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'event_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.eventId = valueDes;
          break;
        case r'event_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.eventVersion = valueDes;
          break;
        case r'check_in_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.checkInId = valueDes;
          break;
        case r'outcome':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              AlumniEventOpsAttendanceResponseDtoOutcomeEnum,
            ),
          ) as AlumniEventOpsAttendanceResponseDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'supersedes_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.supersedesVersion = valueDes;
          break;
        case r'derived_permissions':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              AlumniEventOpsDisclosurePermissionsDto,
            ),
          ) as AlumniEventOpsDisclosurePermissionsDto;
          result.derivedPermissions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventOpsAttendanceResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventOpsAttendanceResponseDtoBuilder();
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

class AlumniEventOpsAttendanceResponseDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PRESENT')
  static const AlumniEventOpsAttendanceResponseDtoOutcomeEnum PRESENT =
      _$alumniEventOpsAttendanceResponseDtoOutcomeEnum_PRESENT;
  @BuiltValueEnumConst(wireName: r'ABSENT')
  static const AlumniEventOpsAttendanceResponseDtoOutcomeEnum ABSENT =
      _$alumniEventOpsAttendanceResponseDtoOutcomeEnum_ABSENT;

  static Serializer<AlumniEventOpsAttendanceResponseDtoOutcomeEnum>
  get serializer => _$alumniEventOpsAttendanceResponseDtoOutcomeEnumSerializer;

  const AlumniEventOpsAttendanceResponseDtoOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<AlumniEventOpsAttendanceResponseDtoOutcomeEnum> get values =>
      _$alumniEventOpsAttendanceResponseDtoOutcomeEnumValues;
  static AlumniEventOpsAttendanceResponseDtoOutcomeEnum valueOf(String name) =>
      _$alumniEventOpsAttendanceResponseDtoOutcomeEnumValueOf(name);
}
