//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_attendance_bulk_mark_dto.g.dart';

/// AcademicPublicationAttendanceBulkMarkDto
///
/// Properties:
/// * [intentId]
/// * [status] - One enabled status code; never defaulted
/// * [confirmedScopeDigest] - Digest of the announced scope the teacher confirmed
@BuiltValue()
abstract class AcademicPublicationAttendanceBulkMarkDto
    implements
        Built<
          AcademicPublicationAttendanceBulkMarkDto,
          AcademicPublicationAttendanceBulkMarkDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// One enabled status code; never defaulted
  @BuiltValueField(wireName: r'status')
  String get status;

  /// Digest of the announced scope the teacher confirmed
  @BuiltValueField(wireName: r'confirmed_scope_digest')
  String get confirmedScopeDigest;

  AcademicPublicationAttendanceBulkMarkDto._();

  factory AcademicPublicationAttendanceBulkMarkDto([
    void updates(AcademicPublicationAttendanceBulkMarkDtoBuilder b),
  ]) = _$AcademicPublicationAttendanceBulkMarkDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationAttendanceBulkMarkDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationAttendanceBulkMarkDto> get serializer =>
      _$AcademicPublicationAttendanceBulkMarkDtoSerializer();
}

class _$AcademicPublicationAttendanceBulkMarkDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationAttendanceBulkMarkDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationAttendanceBulkMarkDto,
    _$AcademicPublicationAttendanceBulkMarkDto,
  ];

  @override
  final String wireName = r'AcademicPublicationAttendanceBulkMarkDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationAttendanceBulkMarkDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'confirmed_scope_digest';
    yield serializers.serialize(
      object.confirmedScopeDigest,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationAttendanceBulkMarkDto object, {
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
    required AcademicPublicationAttendanceBulkMarkDtoBuilder result,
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'confirmed_scope_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.confirmedScopeDigest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationAttendanceBulkMarkDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationAttendanceBulkMarkDtoBuilder();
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
