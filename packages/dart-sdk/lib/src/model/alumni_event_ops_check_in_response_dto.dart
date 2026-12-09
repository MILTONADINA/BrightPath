//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_event_ops_disclosure_permissions_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_ops_check_in_response_dto.g.dart';

/// AlumniEventOpsCheckInResponseDto
///
/// Properties:
/// * [id]
/// * [eventId]
/// * [eventVersion]
/// * [occurredAt]
/// * [correctsId] - Evidence item this one corrects
/// * [reassessmentRequired] - Dependent attendance decisions now requiring reassessment
/// * [derivedPermissions]
@BuiltValue()
abstract class AlumniEventOpsCheckInResponseDto
    implements
        Built<
          AlumniEventOpsCheckInResponseDto,
          AlumniEventOpsCheckInResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'event_id')
  String get eventId;

  @BuiltValueField(wireName: r'event_version')
  num get eventVersion;

  @BuiltValueField(wireName: r'occurred_at')
  DateTime get occurredAt;

  /// Evidence item this one corrects
  @BuiltValueField(wireName: r'corrects_id')
  String? get correctsId;

  /// Dependent attendance decisions now requiring reassessment
  @BuiltValueField(wireName: r'reassessment_required')
  num get reassessmentRequired;

  @BuiltValueField(wireName: r'derived_permissions')
  AlumniEventOpsDisclosurePermissionsDto get derivedPermissions;

  AlumniEventOpsCheckInResponseDto._();

  factory AlumniEventOpsCheckInResponseDto([
    void updates(AlumniEventOpsCheckInResponseDtoBuilder b),
  ]) = _$AlumniEventOpsCheckInResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventOpsCheckInResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventOpsCheckInResponseDto> get serializer =>
      _$AlumniEventOpsCheckInResponseDtoSerializer();
}

class _$AlumniEventOpsCheckInResponseDtoSerializer
    implements PrimitiveSerializer<AlumniEventOpsCheckInResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventOpsCheckInResponseDto,
    _$AlumniEventOpsCheckInResponseDto,
  ];

  @override
  final String wireName = r'AlumniEventOpsCheckInResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventOpsCheckInResponseDto object, {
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
    yield r'occurred_at';
    yield serializers.serialize(
      object.occurredAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'corrects_id';
    yield object.correctsId == null
        ? null
        : serializers.serialize(
            object.correctsId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'reassessment_required';
    yield serializers.serialize(
      object.reassessmentRequired,
      specifiedType: const FullType(num),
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
    AlumniEventOpsCheckInResponseDto object, {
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
    required AlumniEventOpsCheckInResponseDtoBuilder result,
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
        case r'event_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.eventId = valueDes;
          break;
        case r'event_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.eventVersion = valueDes;
          break;
        case r'occurred_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.occurredAt = valueDes;
          break;
        case r'corrects_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.correctsId = valueDes;
          break;
        case r'reassessment_required':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.reassessmentRequired = valueDes;
          break;
        case r'derived_permissions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniEventOpsDisclosurePermissionsDto,
                    ),
                  )
                  as AlumniEventOpsDisclosurePermissionsDto;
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
  AlumniEventOpsCheckInResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventOpsCheckInResponseDtoBuilder();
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
