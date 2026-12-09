//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payment_plan_detailed_page_meta_dto.g.dart';

/// PaymentPlanDetailedPageMetaDto
///
/// Properties:
/// * [total]
/// * [limit]
/// * [hasMore]
/// * [nextCursor]
/// * [generation]
/// * [statusCounts]
@BuiltValue()
abstract class PaymentPlanDetailedPageMetaDto
    implements
        Built<
          PaymentPlanDetailedPageMetaDto,
          PaymentPlanDetailedPageMetaDtoBuilder
        > {
  @BuiltValueField(wireName: r'total')
  num get total;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'generation')
  String get generation;

  @BuiltValueField(wireName: r'statusCounts')
  BuiltMap<String, int> get statusCounts;

  PaymentPlanDetailedPageMetaDto._();

  factory PaymentPlanDetailedPageMetaDto([
    void updates(PaymentPlanDetailedPageMetaDtoBuilder b),
  ]) = _$PaymentPlanDetailedPageMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PaymentPlanDetailedPageMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PaymentPlanDetailedPageMetaDto> get serializer =>
      _$PaymentPlanDetailedPageMetaDtoSerializer();
}

class _$PaymentPlanDetailedPageMetaDtoSerializer
    implements PrimitiveSerializer<PaymentPlanDetailedPageMetaDto> {
  @override
  final Iterable<Type> types = const [
    PaymentPlanDetailedPageMetaDto,
    _$PaymentPlanDetailedPageMetaDto,
  ];

  @override
  final String wireName = r'PaymentPlanDetailedPageMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PaymentPlanDetailedPageMetaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(num),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(num),
    );
    yield r'hasMore';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
    yield r'nextCursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'generation';
    yield serializers.serialize(
      object.generation,
      specifiedType: const FullType(String),
    );
    yield r'statusCounts';
    yield serializers.serialize(
      object.statusCounts,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType(int),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PaymentPlanDetailedPageMetaDto object, {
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
    required PaymentPlanDetailedPageMetaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'total':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.total = valueDes;
          break;
        case r'limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.limit = valueDes;
          break;
        case r'hasMore':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.hasMore = valueDes;
          break;
        case r'nextCursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'generation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.generation = valueDes;
          break;
        case r'statusCounts':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType(int),
                    ]),
                  )
                  as BuiltMap<String, int>;
          result.statusCounts.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PaymentPlanDetailedPageMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PaymentPlanDetailedPageMetaDtoBuilder();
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
