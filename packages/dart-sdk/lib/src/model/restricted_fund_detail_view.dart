//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/restricted_fund_history_page.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'restricted_fund_detail_view.g.dart';

/// RestrictedFundDetailView
///
/// Properties:
/// * [id]
/// * [name]
/// * [purposeRef]
/// * [currency]
/// * [status]
/// * [version]
/// * [createdBy]
/// * [approvedBy]
/// * [approvedAt]
/// * [closedAt]
/// * [pagination]
/// * [allocations]
@BuiltValue()
abstract class RestrictedFundDetailView
    implements
        Built<RestrictedFundDetailView, RestrictedFundDetailViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'purpose_ref')
  String get purposeRef;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'created_by')
  String get createdBy;

  @BuiltValueField(wireName: r'approved_by')
  String? get approvedBy;

  @BuiltValueField(wireName: r'approved_at')
  String? get approvedAt;

  @BuiltValueField(wireName: r'closed_at')
  String? get closedAt;

  @BuiltValueField(wireName: r'pagination')
  RestrictedFundDetailViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'allocations')
  RestrictedFundHistoryPage? get allocations;

  RestrictedFundDetailView._();

  factory RestrictedFundDetailView(
          [void updates(RestrictedFundDetailViewBuilder b)]) =
      _$RestrictedFundDetailView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RestrictedFundDetailViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RestrictedFundDetailView> get serializer =>
      _$RestrictedFundDetailViewSerializer();
}

class _$RestrictedFundDetailViewSerializer
    implements PrimitiveSerializer<RestrictedFundDetailView> {
  @override
  final Iterable<Type> types = const [
    RestrictedFundDetailView,
    _$RestrictedFundDetailView
  ];

  @override
  final String wireName = r'RestrictedFundDetailView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RestrictedFundDetailView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'purpose_ref';
    yield serializers.serialize(
      object.purposeRef,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'created_by';
    yield serializers.serialize(
      object.createdBy,
      specifiedType: const FullType(String),
    );
    yield r'approved_by';
    yield object.approvedBy == null
        ? null
        : serializers.serialize(
            object.approvedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'approved_at';
    yield object.approvedAt == null
        ? null
        : serializers.serialize(
            object.approvedAt,
            specifiedType: const FullType.nullable(String),
          );
    yield r'closed_at';
    yield object.closedAt == null
        ? null
        : serializers.serialize(
            object.closedAt,
            specifiedType: const FullType.nullable(String),
          );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(RestrictedFundDetailViewPaginationEnum),
    );
    if (object.allocations != null) {
      yield r'allocations';
      yield serializers.serialize(
        object.allocations,
        specifiedType: const FullType(RestrictedFundHistoryPage),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RestrictedFundDetailView object, {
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
    required RestrictedFundDetailViewBuilder result,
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
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'purpose_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.purposeRef = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.currency = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.status = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'created_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.createdBy = valueDes;
          break;
        case r'approved_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.approvedBy = valueDes;
          break;
        case r'approved_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.approvedAt = valueDes;
          break;
        case r'closed_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.closedAt = valueDes;
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(RestrictedFundDetailViewPaginationEnum),
          ) as RestrictedFundDetailViewPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'allocations':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(RestrictedFundHistoryPage),
          ) as RestrictedFundHistoryPage;
          result.allocations.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RestrictedFundDetailView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RestrictedFundDetailViewBuilder();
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

class RestrictedFundDetailViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const RestrictedFundDetailViewPaginationEnum LIVE_KEYSET =
      _$restrictedFundDetailViewPaginationEnum_LIVE_KEYSET;

  static Serializer<RestrictedFundDetailViewPaginationEnum> get serializer =>
      _$restrictedFundDetailViewPaginationEnumSerializer;

  const RestrictedFundDetailViewPaginationEnum._(String name) : super(name);

  static BuiltSet<RestrictedFundDetailViewPaginationEnum> get values =>
      _$restrictedFundDetailViewPaginationEnumValues;
  static RestrictedFundDetailViewPaginationEnum valueOf(String name) =>
      _$restrictedFundDetailViewPaginationEnumValueOf(name);
}
