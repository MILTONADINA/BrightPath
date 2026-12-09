//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bulk_import_job_error_response_dto.g.dart';

/// BulkImportJobErrorResponseDto
///
/// Properties:
/// * [row]
/// * [message]
@BuiltValue()
abstract class BulkImportJobErrorResponseDto
    implements
        Built<
          BulkImportJobErrorResponseDto,
          BulkImportJobErrorResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'row')
  num get row;

  @BuiltValueField(wireName: r'message')
  String get message;

  BulkImportJobErrorResponseDto._();

  factory BulkImportJobErrorResponseDto([
    void updates(BulkImportJobErrorResponseDtoBuilder b),
  ]) = _$BulkImportJobErrorResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BulkImportJobErrorResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BulkImportJobErrorResponseDto> get serializer =>
      _$BulkImportJobErrorResponseDtoSerializer();
}

class _$BulkImportJobErrorResponseDtoSerializer
    implements PrimitiveSerializer<BulkImportJobErrorResponseDto> {
  @override
  final Iterable<Type> types = const [
    BulkImportJobErrorResponseDto,
    _$BulkImportJobErrorResponseDto,
  ];

  @override
  final String wireName = r'BulkImportJobErrorResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BulkImportJobErrorResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'row';
    yield serializers.serialize(object.row, specifiedType: const FullType(num));
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BulkImportJobErrorResponseDto object, {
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
    required BulkImportJobErrorResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'row':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.row = valueDes;
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BulkImportJobErrorResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BulkImportJobErrorResponseDtoBuilder();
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
