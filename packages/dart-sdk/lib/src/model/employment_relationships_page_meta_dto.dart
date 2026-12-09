//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_relationships_page_meta_dto.g.dart';

/// EmploymentRelationshipsPageMetaDto
///
/// Properties:
/// * [limit]
/// * [hasMore]
/// * [nextCursor]
/// * [truncated] - True when the bounded scan stopped early (signals only)
@BuiltValue()
abstract class EmploymentRelationshipsPageMetaDto
    implements
        Built<
          EmploymentRelationshipsPageMetaDto,
          EmploymentRelationshipsPageMetaDtoBuilder
        > {
  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  /// True when the bounded scan stopped early (signals only)
  @BuiltValueField(wireName: r'truncated')
  bool? get truncated;

  EmploymentRelationshipsPageMetaDto._();

  factory EmploymentRelationshipsPageMetaDto([
    void updates(EmploymentRelationshipsPageMetaDtoBuilder b),
  ]) = _$EmploymentRelationshipsPageMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentRelationshipsPageMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentRelationshipsPageMetaDto> get serializer =>
      _$EmploymentRelationshipsPageMetaDtoSerializer();
}

class _$EmploymentRelationshipsPageMetaDtoSerializer
    implements PrimitiveSerializer<EmploymentRelationshipsPageMetaDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentRelationshipsPageMetaDto,
    _$EmploymentRelationshipsPageMetaDto,
  ];

  @override
  final String wireName = r'EmploymentRelationshipsPageMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentRelationshipsPageMetaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    if (object.truncated != null) {
      yield r'truncated';
      yield serializers.serialize(
        object.truncated,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentRelationshipsPageMetaDto object, {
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
    required EmploymentRelationshipsPageMetaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
        case r'truncated':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.truncated = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentRelationshipsPageMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentRelationshipsPageMetaDtoBuilder();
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
