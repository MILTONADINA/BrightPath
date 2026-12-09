//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transport_publication_dto.g.dart';

/// TransportPublicationDto
///
/// Properties:
/// * [state]
/// * [version] - Latest published version; null while the route is a draft
@BuiltValue()
abstract class TransportPublicationDto
    implements Built<TransportPublicationDto, TransportPublicationDtoBuilder> {
  @BuiltValueField(wireName: r'state')
  TransportPublicationDtoStateEnum get state;
  // enum stateEnum {  published,  draft,  };

  /// Latest published version; null while the route is a draft
  @BuiltValueField(wireName: r'version')
  num? get version;

  TransportPublicationDto._();

  factory TransportPublicationDto([
    void updates(TransportPublicationDtoBuilder b),
  ]) = _$TransportPublicationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TransportPublicationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TransportPublicationDto> get serializer =>
      _$TransportPublicationDtoSerializer();
}

class _$TransportPublicationDtoSerializer
    implements PrimitiveSerializer<TransportPublicationDto> {
  @override
  final Iterable<Type> types = const [
    TransportPublicationDto,
    _$TransportPublicationDto,
  ];

  @override
  final String wireName = r'TransportPublicationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TransportPublicationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(TransportPublicationDtoStateEnum),
    );
    yield r'version';
    yield object.version == null
        ? null
        : serializers.serialize(
            object.version,
            specifiedType: const FullType.nullable(num),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TransportPublicationDto object, {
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
    required TransportPublicationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TransportPublicationDtoStateEnum,
                    ),
                  )
                  as TransportPublicationDtoStateEnum;
          result.state = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TransportPublicationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TransportPublicationDtoBuilder();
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

class TransportPublicationDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'published')
  static const TransportPublicationDtoStateEnum published =
      _$transportPublicationDtoStateEnum_published;
  @BuiltValueEnumConst(wireName: r'draft')
  static const TransportPublicationDtoStateEnum draft =
      _$transportPublicationDtoStateEnum_draft;

  static Serializer<TransportPublicationDtoStateEnum> get serializer =>
      _$transportPublicationDtoStateEnumSerializer;

  const TransportPublicationDtoStateEnum._(String name) : super(name);

  static BuiltSet<TransportPublicationDtoStateEnum> get values =>
      _$transportPublicationDtoStateEnumValues;
  static TransportPublicationDtoStateEnum valueOf(String name) =>
      _$transportPublicationDtoStateEnumValueOf(name);
}
