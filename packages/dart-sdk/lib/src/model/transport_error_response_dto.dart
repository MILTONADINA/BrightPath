//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/transport_error_meta_dto.dart';
import 'package:brightpath_api/src/model/transport_error_body_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transport_error_response_dto.g.dart';

/// TransportErrorResponseDto
///
/// Properties:
/// * [success]
/// * [data] - Always null on an error response
/// * [error]
/// * [meta]
@BuiltValue()
abstract class TransportErrorResponseDto
    implements
        Built<TransportErrorResponseDto, TransportErrorResponseDtoBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  /// Always null on an error response
  @BuiltValueField(wireName: r'data')
  TransportErrorResponseDtoDataEnum? get data;
  // enum dataEnum {  ,  };

  @BuiltValueField(wireName: r'error')
  TransportErrorBodyDto get error;

  @BuiltValueField(wireName: r'meta')
  TransportErrorMetaDto get meta;

  TransportErrorResponseDto._();

  factory TransportErrorResponseDto([
    void updates(TransportErrorResponseDtoBuilder b),
  ]) = _$TransportErrorResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TransportErrorResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TransportErrorResponseDto> get serializer =>
      _$TransportErrorResponseDtoSerializer();
}

class _$TransportErrorResponseDtoSerializer
    implements PrimitiveSerializer<TransportErrorResponseDto> {
  @override
  final Iterable<Type> types = const [
    TransportErrorResponseDto,
    _$TransportErrorResponseDto,
  ];

  @override
  final String wireName = r'TransportErrorResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TransportErrorResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield object.data == null
        ? null
        : serializers.serialize(
            object.data,
            specifiedType: const FullType.nullable(
              TransportErrorResponseDtoDataEnum,
            ),
          );
    yield r'error';
    yield serializers.serialize(
      object.error,
      specifiedType: const FullType(TransportErrorBodyDto),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(TransportErrorMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TransportErrorResponseDto object, {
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
    required TransportErrorResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      TransportErrorResponseDtoDataEnum,
                    ),
                  )
                  as TransportErrorResponseDtoDataEnum?;
          if (valueDes == null) continue;
          result.data = valueDes;
          break;
        case r'error':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(TransportErrorBodyDto),
                  )
                  as TransportErrorBodyDto;
          result.error.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(TransportErrorMetaDto),
                  )
                  as TransportErrorMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TransportErrorResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TransportErrorResponseDtoBuilder();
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

class TransportErrorResponseDtoDataEnum extends EnumClass {
  static Serializer<TransportErrorResponseDtoDataEnum> get serializer =>
      _$transportErrorResponseDtoDataEnumSerializer;

  const TransportErrorResponseDtoDataEnum._(String name) : super(name);

  static BuiltSet<TransportErrorResponseDtoDataEnum> get values =>
      _$transportErrorResponseDtoDataEnumValues;
  static TransportErrorResponseDtoDataEnum valueOf(String name) =>
      _$transportErrorResponseDtoDataEnumValueOf(name);
}
