//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// OpenAPI Generator 7.20.0 conservatively imports collection/JSON helpers
// for schemas that do not always use them. Generated sources stay strict for
// every behavioral diagnostic while acknowledging those generator-owned
// imports.
// ignore_for_file: unused_element, unused_import
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';

import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bright_path_response_meta.g.dart';

/// BrightPathResponseMeta
///
/// Properties:
/// * [total]
/// * [count]
/// * [page]
/// * [limit]
/// * [timestamp]
@BuiltValue()
abstract class BrightPathResponseMeta
    implements Built<BrightPathResponseMeta, BrightPathResponseMetaBuilder> {
  @BuiltValueField(wireName: r'total')
  int? get total;

  @BuiltValueField(wireName: r'count')
  int? get count;

  @BuiltValueField(wireName: r'page')
  int? get page;

  @BuiltValueField(wireName: r'limit')
  int? get limit;

  @BuiltValueField(wireName: r'timestamp')
  DateTime? get timestamp;

  BrightPathResponseMeta._();

  factory BrightPathResponseMeta(
          [void updates(BrightPathResponseMetaBuilder b)]) =
      _$BrightPathResponseMeta;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BrightPathResponseMetaBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BrightPathResponseMeta> get serializer =>
      _$BrightPathResponseMetaSerializer();
}

class _$BrightPathResponseMetaSerializer
    implements PrimitiveSerializer<BrightPathResponseMeta> {
  @override
  final Iterable<Type> types = const [
    BrightPathResponseMeta,
    _$BrightPathResponseMeta
  ];

  @override
  final String wireName = r'BrightPathResponseMeta';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BrightPathResponseMeta object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.total != null) {
      yield r'total';
      yield serializers.serialize(
        object.total,
        specifiedType: const FullType(int),
      );
    }
    if (object.count != null) {
      yield r'count';
      yield serializers.serialize(
        object.count,
        specifiedType: const FullType(int),
      );
    }
    if (object.page != null) {
      yield r'page';
      yield serializers.serialize(
        object.page,
        specifiedType: const FullType(int),
      );
    }
    if (object.limit != null) {
      yield r'limit';
      yield serializers.serialize(
        object.limit,
        specifiedType: const FullType(int),
      );
    }
    if (object.timestamp != null) {
      yield r'timestamp';
      yield serializers.serialize(
        object.timestamp,
        specifiedType: const FullType(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    BrightPathResponseMeta object, {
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
    required BrightPathResponseMetaBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'total':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.total = valueDes;
          break;
        case r'count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.count = valueDes;
          break;
        case r'page':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.page = valueDes;
          break;
        case r'limit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.limit = valueDes;
          break;
        case r'timestamp':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.timestamp = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BrightPathResponseMeta deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BrightPathResponseMetaBuilder();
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
