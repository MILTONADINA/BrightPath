//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/purchase_policy_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/purchase_view_dto.dart';
import 'package:brightpath_api/src/model/purchase_supplier_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'purchase_board_dto.g.dart';

/// PurchaseBoardDto
///
/// Properties:
/// * [suppliers]
/// * [currencies]
/// * [requests]
/// * [preparer]
/// * [pagination]
/// * [nextCursor]
/// * [supplierCursor]
/// * [policyCursor]
/// * [proposals]
/// * [currencyOptions]
@BuiltValue()
abstract class PurchaseBoardDto
    implements Built<PurchaseBoardDto, PurchaseBoardDtoBuilder> {
  @BuiltValueField(wireName: r'suppliers')
  BuiltList<PurchaseSupplierDto> get suppliers;

  @BuiltValueField(wireName: r'currencies')
  BuiltList<String> get currencies;

  @BuiltValueField(wireName: r'requests')
  BuiltList<PurchaseViewDto> get requests;

  @BuiltValueField(wireName: r'preparer')
  bool get preparer;

  @BuiltValueField(wireName: r'pagination')
  PurchaseBoardDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'supplierCursor')
  String? get supplierCursor;

  @BuiltValueField(wireName: r'policyCursor')
  String? get policyCursor;

  @BuiltValueField(wireName: r'proposals')
  BuiltList<PurchasePolicyDto> get proposals;

  @BuiltValueField(wireName: r'currencyOptions')
  BuiltList<String> get currencyOptions;

  PurchaseBoardDto._();

  factory PurchaseBoardDto([void updates(PurchaseBoardDtoBuilder b)]) =
      _$PurchaseBoardDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PurchaseBoardDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PurchaseBoardDto> get serializer =>
      _$PurchaseBoardDtoSerializer();
}

class _$PurchaseBoardDtoSerializer
    implements PrimitiveSerializer<PurchaseBoardDto> {
  @override
  final Iterable<Type> types = const [PurchaseBoardDto, _$PurchaseBoardDto];

  @override
  final String wireName = r'PurchaseBoardDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PurchaseBoardDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'suppliers';
    yield serializers.serialize(
      object.suppliers,
      specifiedType: const FullType(BuiltList, [FullType(PurchaseSupplierDto)]),
    );
    yield r'currencies';
    yield serializers.serialize(
      object.currencies,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'requests';
    yield serializers.serialize(
      object.requests,
      specifiedType: const FullType(BuiltList, [FullType(PurchaseViewDto)]),
    );
    yield r'preparer';
    yield serializers.serialize(
      object.preparer,
      specifiedType: const FullType(bool),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(PurchaseBoardDtoPaginationEnum),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'supplierCursor';
    yield object.supplierCursor == null
        ? null
        : serializers.serialize(
            object.supplierCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'policyCursor';
    yield object.policyCursor == null
        ? null
        : serializers.serialize(
            object.policyCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'proposals';
    yield serializers.serialize(
      object.proposals,
      specifiedType: const FullType(BuiltList, [FullType(PurchasePolicyDto)]),
    );
    yield r'currencyOptions';
    yield serializers.serialize(
      object.currencyOptions,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PurchaseBoardDto object, {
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
    required PurchaseBoardDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'suppliers':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(PurchaseSupplierDto)]),
          ) as BuiltList<PurchaseSupplierDto>;
          result.suppliers.replace(valueDes);
          break;
        case r'currencies':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.currencies.replace(valueDes);
          break;
        case r'requests':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(PurchaseViewDto)]),
          ) as BuiltList<PurchaseViewDto>;
          result.requests.replace(valueDes);
          break;
        case r'preparer':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.preparer = valueDes;
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(PurchaseBoardDtoPaginationEnum),
          ) as PurchaseBoardDtoPaginationEnum;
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
        case r'supplierCursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.supplierCursor = valueDes;
          break;
        case r'policyCursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.policyCursor = valueDes;
          break;
        case r'proposals':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(PurchasePolicyDto)]),
          ) as BuiltList<PurchasePolicyDto>;
          result.proposals.replace(valueDes);
          break;
        case r'currencyOptions':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.currencyOptions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PurchaseBoardDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PurchaseBoardDtoBuilder();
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

class PurchaseBoardDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const PurchaseBoardDtoPaginationEnum LIVE_KEYSET =
      _$purchaseBoardDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<PurchaseBoardDtoPaginationEnum> get serializer =>
      _$purchaseBoardDtoPaginationEnumSerializer;

  const PurchaseBoardDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<PurchaseBoardDtoPaginationEnum> get values =>
      _$purchaseBoardDtoPaginationEnumValues;
  static PurchaseBoardDtoPaginationEnum valueOf(String name) =>
      _$purchaseBoardDtoPaginationEnumValueOf(name);
}
