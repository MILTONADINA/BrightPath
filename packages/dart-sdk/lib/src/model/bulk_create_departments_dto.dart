//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/bulk_department_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bulk_create_departments_dto.g.dart';

/// BulkCreateDepartmentsDto
///
/// Properties:
/// * [departments] - Departments (1–100)
@BuiltValue()
abstract class BulkCreateDepartmentsDto
    implements
        Built<BulkCreateDepartmentsDto, BulkCreateDepartmentsDtoBuilder> {
  /// Departments (1–100)
  @BuiltValueField(wireName: r'departments')
  BuiltList<BulkDepartmentItemDto> get departments;

  BulkCreateDepartmentsDto._();

  factory BulkCreateDepartmentsDto([
    void updates(BulkCreateDepartmentsDtoBuilder b),
  ]) = _$BulkCreateDepartmentsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BulkCreateDepartmentsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BulkCreateDepartmentsDto> get serializer =>
      _$BulkCreateDepartmentsDtoSerializer();
}

class _$BulkCreateDepartmentsDtoSerializer
    implements PrimitiveSerializer<BulkCreateDepartmentsDto> {
  @override
  final Iterable<Type> types = const [
    BulkCreateDepartmentsDto,
    _$BulkCreateDepartmentsDto,
  ];

  @override
  final String wireName = r'BulkCreateDepartmentsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BulkCreateDepartmentsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'departments';
    yield serializers.serialize(
      object.departments,
      specifiedType: const FullType(BuiltList, [
        FullType(BulkDepartmentItemDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BulkCreateDepartmentsDto object, {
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
    required BulkCreateDepartmentsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'departments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(BulkDepartmentItemDto),
                    ]),
                  )
                  as BuiltList<BulkDepartmentItemDto>;
          result.departments.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BulkCreateDepartmentsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BulkCreateDepartmentsDtoBuilder();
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
