//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bulk_import_duplicate_response_dto.g.dart';

/// BulkImportDuplicateResponseDto
///
/// Properties:
/// * [row]
/// * [type]
/// * [key]
@BuiltValue()
abstract class BulkImportDuplicateResponseDto
    implements
        Built<
          BulkImportDuplicateResponseDto,
          BulkImportDuplicateResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'row')
  num get row;

  @BuiltValueField(wireName: r'type')
  String get type;

  @BuiltValueField(wireName: r'key')
  String get key;

  BulkImportDuplicateResponseDto._();

  factory BulkImportDuplicateResponseDto([
    void updates(BulkImportDuplicateResponseDtoBuilder b),
  ]) = _$BulkImportDuplicateResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BulkImportDuplicateResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BulkImportDuplicateResponseDto> get serializer =>
      _$BulkImportDuplicateResponseDtoSerializer();
}

class _$BulkImportDuplicateResponseDtoSerializer
    implements PrimitiveSerializer<BulkImportDuplicateResponseDto> {
  @override
  final Iterable<Type> types = const [
    BulkImportDuplicateResponseDto,
    _$BulkImportDuplicateResponseDto,
  ];

  @override
  final String wireName = r'BulkImportDuplicateResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BulkImportDuplicateResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'row';
    yield serializers.serialize(object.row, specifiedType: const FullType(num));
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(String),
    );
    yield r'key';
    yield serializers.serialize(
      object.key,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BulkImportDuplicateResponseDto object, {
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
    required BulkImportDuplicateResponseDtoBuilder result,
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
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.type = valueDes;
          break;
        case r'key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.key = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BulkImportDuplicateResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BulkImportDuplicateResponseDtoBuilder();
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
