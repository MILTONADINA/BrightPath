//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/supplier_row_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'supplier_page_dto.g.dart';

/// SupplierPageDto
///
/// Properties:
/// * [pagination]
/// * [nextCursor]
/// * [preparer]
/// * [suppliers]
@BuiltValue()
abstract class SupplierPageDto
    implements Built<SupplierPageDto, SupplierPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  SupplierPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'preparer')
  bool get preparer;

  @BuiltValueField(wireName: r'suppliers')
  BuiltList<SupplierRowDto> get suppliers;

  SupplierPageDto._();

  factory SupplierPageDto([void updates(SupplierPageDtoBuilder b)]) =
      _$SupplierPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SupplierPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SupplierPageDto> get serializer =>
      _$SupplierPageDtoSerializer();
}

class _$SupplierPageDtoSerializer
    implements PrimitiveSerializer<SupplierPageDto> {
  @override
  final Iterable<Type> types = const [SupplierPageDto, _$SupplierPageDto];

  @override
  final String wireName = r'SupplierPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SupplierPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(SupplierPageDtoPaginationEnum),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'preparer';
    yield serializers.serialize(
      object.preparer,
      specifiedType: const FullType(bool),
    );
    yield r'suppliers';
    yield serializers.serialize(
      object.suppliers,
      specifiedType: const FullType(BuiltList, [FullType(SupplierRowDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SupplierPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required SupplierPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(SupplierPageDtoPaginationEnum),
          ) as SupplierPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'preparer':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.preparer = valueDes;
          break;
        case r'suppliers':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(SupplierRowDto)]),
          ) as BuiltList<SupplierRowDto>;
          result.suppliers.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SupplierPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SupplierPageDtoBuilder();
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

class SupplierPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const SupplierPageDtoPaginationEnum LIVE_KEYSET =
      _$supplierPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<SupplierPageDtoPaginationEnum> get serializer =>
      _$supplierPageDtoPaginationEnumSerializer;

  const SupplierPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<SupplierPageDtoPaginationEnum> get values =>
      _$supplierPageDtoPaginationEnumValues;
  static SupplierPageDtoPaginationEnum valueOf(String name) =>
      _$supplierPageDtoPaginationEnumValueOf(name);
}
