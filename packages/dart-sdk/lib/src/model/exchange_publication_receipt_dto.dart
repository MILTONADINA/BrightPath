//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'exchange_publication_receipt_dto.g.dart';

/// ExchangePublicationReceiptDto
///
/// Properties:
/// * [id]
/// * [family]
/// * [catalogueKey]
/// * [publicationVersion]
/// * [sourceRef]
/// * [sourceVersion]
/// * [targetRef]
@BuiltValue()
abstract class ExchangePublicationReceiptDto
    implements
        Built<ExchangePublicationReceiptDto,
            ExchangePublicationReceiptDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'family')
  String get family;

  @BuiltValueField(wireName: r'catalogue_key')
  String get catalogueKey;

  @BuiltValueField(wireName: r'publication_version')
  num get publicationVersion;

  @BuiltValueField(wireName: r'source_ref')
  String get sourceRef;

  @BuiltValueField(wireName: r'source_version')
  num get sourceVersion;

  @BuiltValueField(wireName: r'target_ref')
  String get targetRef;

  ExchangePublicationReceiptDto._();

  factory ExchangePublicationReceiptDto(
          [void updates(ExchangePublicationReceiptDtoBuilder b)]) =
      _$ExchangePublicationReceiptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ExchangePublicationReceiptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ExchangePublicationReceiptDto> get serializer =>
      _$ExchangePublicationReceiptDtoSerializer();
}

class _$ExchangePublicationReceiptDtoSerializer
    implements PrimitiveSerializer<ExchangePublicationReceiptDto> {
  @override
  final Iterable<Type> types = const [
    ExchangePublicationReceiptDto,
    _$ExchangePublicationReceiptDto
  ];

  @override
  final String wireName = r'ExchangePublicationReceiptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ExchangePublicationReceiptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'family';
    yield serializers.serialize(
      object.family,
      specifiedType: const FullType(String),
    );
    yield r'catalogue_key';
    yield serializers.serialize(
      object.catalogueKey,
      specifiedType: const FullType(String),
    );
    yield r'publication_version';
    yield serializers.serialize(
      object.publicationVersion,
      specifiedType: const FullType(num),
    );
    yield r'source_ref';
    yield serializers.serialize(
      object.sourceRef,
      specifiedType: const FullType(String),
    );
    yield r'source_version';
    yield serializers.serialize(
      object.sourceVersion,
      specifiedType: const FullType(num),
    );
    yield r'target_ref';
    yield serializers.serialize(
      object.targetRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ExchangePublicationReceiptDto object, {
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
    required ExchangePublicationReceiptDtoBuilder result,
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
        case r'family':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.family = valueDes;
          break;
        case r'catalogue_key':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.catalogueKey = valueDes;
          break;
        case r'publication_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.publicationVersion = valueDes;
          break;
        case r'source_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sourceRef = valueDes;
          break;
        case r'source_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.sourceVersion = valueDes;
          break;
        case r'target_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.targetRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ExchangePublicationReceiptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ExchangePublicationReceiptDtoBuilder();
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
