//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_academic_year_compat_dto.g.dart';

/// CreateAcademicYearCompatDto
///
/// Properties:
/// * [name] - Academic year name
/// * [startDate] - Start date (ISO 8601)
/// * [endDate] - End date (ISO 8601)
/// * [isCurrent] - Whether this is the current year
/// * [status] - Status
/// * [schoolId] - School id (accepted for compatibility, not persisted)
/// * [tenantId] - Tenant id (ignored — derived from JWT)
@BuiltValue()
abstract class CreateAcademicYearCompatDto
    implements
        Built<CreateAcademicYearCompatDto, CreateAcademicYearCompatDtoBuilder> {
  /// Academic year name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Start date (ISO 8601)
  @BuiltValueField(wireName: r'start_date')
  String get startDate;

  /// End date (ISO 8601)
  @BuiltValueField(wireName: r'end_date')
  String get endDate;

  /// Whether this is the current year
  @BuiltValueField(wireName: r'is_current')
  bool? get isCurrent;

  /// Status
  @BuiltValueField(wireName: r'status')
  String? get status;

  /// School id (accepted for compatibility, not persisted)
  @BuiltValueField(wireName: r'school_id')
  String? get schoolId;

  /// Tenant id (ignored — derived from JWT)
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  CreateAcademicYearCompatDto._();

  factory CreateAcademicYearCompatDto([
    void updates(CreateAcademicYearCompatDtoBuilder b),
  ]) = _$CreateAcademicYearCompatDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateAcademicYearCompatDtoBuilder b) =>
      b..status = 'active';

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateAcademicYearCompatDto> get serializer =>
      _$CreateAcademicYearCompatDtoSerializer();
}

class _$CreateAcademicYearCompatDtoSerializer
    implements PrimitiveSerializer<CreateAcademicYearCompatDto> {
  @override
  final Iterable<Type> types = const [
    CreateAcademicYearCompatDto,
    _$CreateAcademicYearCompatDto,
  ];

  @override
  final String wireName = r'CreateAcademicYearCompatDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateAcademicYearCompatDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'start_date';
    yield serializers.serialize(
      object.startDate,
      specifiedType: const FullType(String),
    );
    yield r'end_date';
    yield serializers.serialize(
      object.endDate,
      specifiedType: const FullType(String),
    );
    if (object.isCurrent != null) {
      yield r'is_current';
      yield serializers.serialize(
        object.isCurrent,
        specifiedType: const FullType(bool),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(String),
      );
    }
    if (object.schoolId != null) {
      yield r'school_id';
      yield serializers.serialize(
        object.schoolId,
        specifiedType: const FullType(String),
      );
    }
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateAcademicYearCompatDto object, {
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
    required CreateAcademicYearCompatDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'start_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startDate = valueDes;
          break;
        case r'end_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endDate = valueDes;
          break;
        case r'is_current':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isCurrent = valueDes;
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
        case r'school_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schoolId = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateAcademicYearCompatDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateAcademicYearCompatDtoBuilder();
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
