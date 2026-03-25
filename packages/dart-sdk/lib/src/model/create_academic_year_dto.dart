//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_academic_year_dto.g.dart';

/// CreateAcademicYearDto
///
/// Properties:
/// * [tenantId] - Tenant ID
/// * [name] - Academic year name
/// * [startDate] - Start date
/// * [endDate] - End date
/// * [isCurrent] - Whether this is the current academic year
/// * [status] - Status of the academic year
@BuiltValue()
abstract class CreateAcademicYearDto implements Built<CreateAcademicYearDto, CreateAcademicYearDtoBuilder> {
  /// Tenant ID
  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  /// Academic year name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Start date
  @BuiltValueField(wireName: r'start_date')
  String get startDate;

  /// End date
  @BuiltValueField(wireName: r'end_date')
  String get endDate;

  /// Whether this is the current academic year
  @BuiltValueField(wireName: r'is_current')
  bool? get isCurrent;

  /// Status of the academic year
  @BuiltValueField(wireName: r'status')
  String get status;

  CreateAcademicYearDto._();

  factory CreateAcademicYearDto([void updates(CreateAcademicYearDtoBuilder b)]) = _$CreateAcademicYearDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateAcademicYearDtoBuilder b) => b
      ..isCurrent = false;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateAcademicYearDto> get serializer => _$CreateAcademicYearDtoSerializer();
}

class _$CreateAcademicYearDtoSerializer implements PrimitiveSerializer<CreateAcademicYearDto> {
  @override
  final Iterable<Type> types = const [CreateAcademicYearDto, _$CreateAcademicYearDto];

  @override
  final String wireName = r'CreateAcademicYearDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateAcademicYearDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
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
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateAcademicYearDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CreateAcademicYearDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tenant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.tenantId = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'start_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.startDate = valueDes;
          break;
        case r'end_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.endDate = valueDes;
          break;
        case r'is_current':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.isCurrent = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateAcademicYearDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateAcademicYearDtoBuilder();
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

