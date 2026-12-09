//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_read_boundary_dto.g.dart';

/// DurableProcessReadBoundaryDto
///
/// Properties:
/// * [kind]
/// * [at]
/// * [chunkBytes]
@BuiltValue()
abstract class DurableProcessReadBoundaryDto
    implements
        Built<
          DurableProcessReadBoundaryDto,
          DurableProcessReadBoundaryDtoBuilder
        > {
  @BuiltValueField(wireName: r'kind')
  DurableProcessReadBoundaryDtoKindEnum get kind;
  // enum kindEnum {  CAPABILITY_EXPIRY,  CHUNK,  };

  @BuiltValueField(wireName: r'at')
  DateTime? get at;

  @BuiltValueField(wireName: r'chunk_bytes')
  num? get chunkBytes;

  DurableProcessReadBoundaryDto._();

  factory DurableProcessReadBoundaryDto([
    void updates(DurableProcessReadBoundaryDtoBuilder b),
  ]) = _$DurableProcessReadBoundaryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessReadBoundaryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessReadBoundaryDto> get serializer =>
      _$DurableProcessReadBoundaryDtoSerializer();
}

class _$DurableProcessReadBoundaryDtoSerializer
    implements PrimitiveSerializer<DurableProcessReadBoundaryDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessReadBoundaryDto,
    _$DurableProcessReadBoundaryDto,
  ];

  @override
  final String wireName = r'DurableProcessReadBoundaryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessReadBoundaryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(DurableProcessReadBoundaryDtoKindEnum),
    );
    if (object.at != null) {
      yield r'at';
      yield serializers.serialize(
        object.at,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
    if (object.chunkBytes != null) {
      yield r'chunk_bytes';
      yield serializers.serialize(
        object.chunkBytes,
        specifiedType: const FullType.nullable(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    DurableProcessReadBoundaryDto object, {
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
    required DurableProcessReadBoundaryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DurableProcessReadBoundaryDtoKindEnum,
                    ),
                  )
                  as DurableProcessReadBoundaryDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.at = valueDes;
          break;
        case r'chunk_bytes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.chunkBytes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DurableProcessReadBoundaryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessReadBoundaryDtoBuilder();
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

class DurableProcessReadBoundaryDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CAPABILITY_EXPIRY')
  static const DurableProcessReadBoundaryDtoKindEnum CAPABILITY_EXPIRY =
      _$durableProcessReadBoundaryDtoKindEnum_CAPABILITY_EXPIRY;
  @BuiltValueEnumConst(wireName: r'CHUNK')
  static const DurableProcessReadBoundaryDtoKindEnum CHUNK =
      _$durableProcessReadBoundaryDtoKindEnum_CHUNK;

  static Serializer<DurableProcessReadBoundaryDtoKindEnum> get serializer =>
      _$durableProcessReadBoundaryDtoKindEnumSerializer;

  const DurableProcessReadBoundaryDtoKindEnum._(String name) : super(name);

  static BuiltSet<DurableProcessReadBoundaryDtoKindEnum> get values =>
      _$durableProcessReadBoundaryDtoKindEnumValues;
  static DurableProcessReadBoundaryDtoKindEnum valueOf(String name) =>
      _$durableProcessReadBoundaryDtoKindEnumValueOf(name);
}
