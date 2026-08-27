//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_quarantine_page_meta_dto.g.dart';

/// FinanceQuarantinePageMetaDto
///
/// Properties:
/// * [total]
/// * [limit]
/// * [hasMore]
/// * [nextCursor]
/// * [generation]
@BuiltValue()
abstract class FinanceQuarantinePageMetaDto
    implements
        Built<
          FinanceQuarantinePageMetaDto,
          FinanceQuarantinePageMetaDtoBuilder
        > {
  @BuiltValueField(wireName: r'total')
  num get total;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  @BuiltValueField(wireName: r'nextCursor')
  JsonObject? get nextCursor;

  @BuiltValueField(wireName: r'generation')
  String get generation;

  FinanceQuarantinePageMetaDto._();

  factory FinanceQuarantinePageMetaDto([
    void updates(FinanceQuarantinePageMetaDtoBuilder b),
  ]) = _$FinanceQuarantinePageMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceQuarantinePageMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceQuarantinePageMetaDto> get serializer =>
      _$FinanceQuarantinePageMetaDtoSerializer();
}

class _$FinanceQuarantinePageMetaDtoSerializer
    implements PrimitiveSerializer<FinanceQuarantinePageMetaDto> {
  @override
  final Iterable<Type> types = const [
    FinanceQuarantinePageMetaDto,
    _$FinanceQuarantinePageMetaDto,
  ];

  @override
  final String wireName = r'FinanceQuarantinePageMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceQuarantinePageMetaDto object, {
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
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'generation';
    yield serializers.serialize(
      object.generation,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceQuarantinePageMetaDto object, {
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
    required FinanceQuarantinePageMetaDtoBuilder result,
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
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceQuarantinePageMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceQuarantinePageMetaDtoBuilder();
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
