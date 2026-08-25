//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bulk_department_item_dto.g.dart';

/// BulkDepartmentItemDto
///
/// Properties:
/// * [name] - Department name
/// * [code] - Department code
/// * [description] - Department description
/// * [headOfDepartmentId] - Head of department staff ID
/// * [schoolId] - School ID for multi-school tenants
/// * [budgetAllocated] - Budget allocated to the department
/// * [isActive] - Whether the department is active
/// * [tenantId] - Tenant id (accepted for compatibility, ignored)
@BuiltValue()
abstract class BulkDepartmentItemDto
    implements Built<BulkDepartmentItemDto, BulkDepartmentItemDtoBuilder> {
  /// Department name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Department code
  @BuiltValueField(wireName: r'code')
  String? get code;

  /// Department description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Head of department staff ID
  @BuiltValueField(wireName: r'head_of_department_id')
  String? get headOfDepartmentId;

  /// School ID for multi-school tenants
  @BuiltValueField(wireName: r'school_id')
  String? get schoolId;

  /// Budget allocated to the department
  @BuiltValueField(wireName: r'budget_allocated')
  num? get budgetAllocated;

  /// Whether the department is active
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  /// Tenant id (accepted for compatibility, ignored)
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  BulkDepartmentItemDto._();

  factory BulkDepartmentItemDto([
    void updates(BulkDepartmentItemDtoBuilder b),
  ]) = _$BulkDepartmentItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BulkDepartmentItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BulkDepartmentItemDto> get serializer =>
      _$BulkDepartmentItemDtoSerializer();
}

class _$BulkDepartmentItemDtoSerializer
    implements PrimitiveSerializer<BulkDepartmentItemDto> {
  @override
  final Iterable<Type> types = const [
    BulkDepartmentItemDto,
    _$BulkDepartmentItemDto,
  ];

  @override
  final String wireName = r'BulkDepartmentItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BulkDepartmentItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    if (object.code != null) {
      yield r'code';
      yield serializers.serialize(
        object.code,
        specifiedType: const FullType(String),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.headOfDepartmentId != null) {
      yield r'head_of_department_id';
      yield serializers.serialize(
        object.headOfDepartmentId,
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
    if (object.budgetAllocated != null) {
      yield r'budget_allocated';
      yield serializers.serialize(
        object.budgetAllocated,
        specifiedType: const FullType(num),
      );
    }
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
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
    BulkDepartmentItemDto object, {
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
    required BulkDepartmentItemDtoBuilder result,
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
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'head_of_department_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.headOfDepartmentId = valueDes;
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
        case r'budget_allocated':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.budgetAllocated = valueDes;
          break;
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isActive = valueDes;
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
  BulkDepartmentItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BulkDepartmentItemDtoBuilder();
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
