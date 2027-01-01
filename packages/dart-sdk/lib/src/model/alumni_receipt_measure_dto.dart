//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_receipt_measure_dto.g.dart';

/// AlumniReceiptMeasureDto
///
/// Properties:
/// * [id]
/// * [name]
/// * [purpose]
@BuiltValue()
abstract class AlumniReceiptMeasureDto
    implements Built<AlumniReceiptMeasureDto, AlumniReceiptMeasureDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'purpose')
  String? get purpose;

  AlumniReceiptMeasureDto._();

  factory AlumniReceiptMeasureDto(
          [void updates(AlumniReceiptMeasureDtoBuilder b)]) =
      _$AlumniReceiptMeasureDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniReceiptMeasureDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniReceiptMeasureDto> get serializer =>
      _$AlumniReceiptMeasureDtoSerializer();
}

class _$AlumniReceiptMeasureDtoSerializer
    implements PrimitiveSerializer<AlumniReceiptMeasureDto> {
  @override
  final Iterable<Type> types = const [
    AlumniReceiptMeasureDto,
    _$AlumniReceiptMeasureDto
  ];

  @override
  final String wireName = r'AlumniReceiptMeasureDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniReceiptMeasureDto object, {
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
    yield r'purpose';
    yield object.purpose == null
        ? null
        : serializers.serialize(
            object.purpose,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniReceiptMeasureDto object, {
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
    required AlumniReceiptMeasureDtoBuilder result,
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
        case r'purpose':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.purpose = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniReceiptMeasureDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniReceiptMeasureDtoBuilder();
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
