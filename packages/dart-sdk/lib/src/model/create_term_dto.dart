//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_term_dto.g.dart';

/// CreateTermDto
///
/// Properties:
/// * [tenantId] - Tenant ID
/// * [academicYearId] - Academic year ID
/// * [name] - Term name
/// * [number] - Term number
/// * [startDate] - Start date
/// * [endDate] - End date
/// * [isCurrent] - Whether this is the current term
@BuiltValue()
abstract class CreateTermDto implements Built<CreateTermDto, CreateTermDtoBuilder> {
  /// Tenant ID
  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  /// Academic year ID
  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  /// Term name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Term number
  @BuiltValueField(wireName: r'number')
  num get number;

  /// Start date
  @BuiltValueField(wireName: r'start_date')
  String get startDate;

  /// End date
  @BuiltValueField(wireName: r'end_date')
  String get endDate;

  /// Whether this is the current term
  @BuiltValueField(wireName: r'is_current')
  bool? get isCurrent;

  CreateTermDto._();

  factory CreateTermDto([void updates(CreateTermDtoBuilder b)]) = _$CreateTermDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateTermDtoBuilder b) => b
      ..isCurrent = false;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateTermDto> get serializer => _$CreateTermDtoSerializer();
}

class _$CreateTermDtoSerializer implements PrimitiveSerializer<CreateTermDto> {
  @override
  final Iterable<Type> types = const [CreateTermDto, _$CreateTermDto];

  @override
  final String wireName = r'CreateTermDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateTermDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'academic_year_id';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'number';
    yield serializers.serialize(
      object.number,
      specifiedType: const FullType(num),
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
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateTermDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CreateTermDtoBuilder result,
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
        case r'academic_year_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.academicYearId = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.number = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateTermDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateTermDtoBuilder();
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

