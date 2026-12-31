//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/verified_evidence_receipt_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'verified_evidence_receipt_page_view.g.dart';

/// VerifiedEvidenceReceiptPageView
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class VerifiedEvidenceReceiptPageView
    implements
        Built<VerifiedEvidenceReceiptPageView,
            VerifiedEvidenceReceiptPageViewBuilder> {
  @BuiltValueField(wireName: r'pagination')
  VerifiedEvidenceReceiptPageViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<VerifiedEvidenceReceiptView> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  VerifiedEvidenceReceiptPageView._();

  factory VerifiedEvidenceReceiptPageView(
          [void updates(VerifiedEvidenceReceiptPageViewBuilder b)]) =
      _$VerifiedEvidenceReceiptPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(VerifiedEvidenceReceiptPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<VerifiedEvidenceReceiptPageView> get serializer =>
      _$VerifiedEvidenceReceiptPageViewSerializer();
}

class _$VerifiedEvidenceReceiptPageViewSerializer
    implements PrimitiveSerializer<VerifiedEvidenceReceiptPageView> {
  @override
  final Iterable<Type> types = const [
    VerifiedEvidenceReceiptPageView,
    _$VerifiedEvidenceReceiptPageView
  ];

  @override
  final String wireName = r'VerifiedEvidenceReceiptPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    VerifiedEvidenceReceiptPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(VerifiedEvidenceReceiptPageViewPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(VerifiedEvidenceReceiptView)]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    VerifiedEvidenceReceiptPageView object, {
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
    required VerifiedEvidenceReceiptPageViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(VerifiedEvidenceReceiptPageViewPaginationEnum),
          ) as VerifiedEvidenceReceiptPageViewPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(VerifiedEvidenceReceiptView)]),
          ) as BuiltList<VerifiedEvidenceReceiptView>;
          result.data.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  VerifiedEvidenceReceiptPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = VerifiedEvidenceReceiptPageViewBuilder();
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

class VerifiedEvidenceReceiptPageViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const VerifiedEvidenceReceiptPageViewPaginationEnum LIVE_KEYSET =
      _$verifiedEvidenceReceiptPageViewPaginationEnum_LIVE_KEYSET;

  static Serializer<VerifiedEvidenceReceiptPageViewPaginationEnum>
      get serializer =>
          _$verifiedEvidenceReceiptPageViewPaginationEnumSerializer;

  const VerifiedEvidenceReceiptPageViewPaginationEnum._(String name)
      : super(name);

  static BuiltSet<VerifiedEvidenceReceiptPageViewPaginationEnum> get values =>
      _$verifiedEvidenceReceiptPageViewPaginationEnumValues;
  static VerifiedEvidenceReceiptPageViewPaginationEnum valueOf(String name) =>
      _$verifiedEvidenceReceiptPageViewPaginationEnumValueOf(name);
}
