//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_evidence_receipt_dto.g.dart';

/// LmsEvidenceReceiptDto
///
/// Properties:
/// * [id]
/// * [version]
/// * [supersedesId]
@BuiltValue()
abstract class LmsEvidenceReceiptDto
    implements Built<LmsEvidenceReceiptDto, LmsEvidenceReceiptDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'supersedesId')
  String? get supersedesId;

  LmsEvidenceReceiptDto._();

  factory LmsEvidenceReceiptDto(
      [void updates(LmsEvidenceReceiptDtoBuilder b)]) = _$LmsEvidenceReceiptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsEvidenceReceiptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsEvidenceReceiptDto> get serializer =>
      _$LmsEvidenceReceiptDtoSerializer();
}

class _$LmsEvidenceReceiptDtoSerializer
    implements PrimitiveSerializer<LmsEvidenceReceiptDto> {
  @override
  final Iterable<Type> types = const [
    LmsEvidenceReceiptDto,
    _$LmsEvidenceReceiptDto
  ];

  @override
  final String wireName = r'LmsEvidenceReceiptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsEvidenceReceiptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'supersedesId';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsEvidenceReceiptDto object, {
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
    required LmsEvidenceReceiptDtoBuilder result,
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
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'supersedesId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsEvidenceReceiptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsEvidenceReceiptDtoBuilder();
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
