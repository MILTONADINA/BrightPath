//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'disclosure_request_dto.g.dart';

/// DisclosureRequestDto
///
/// Properties:
/// * [id]
/// * [state]
@BuiltValue()
abstract class DisclosureRequestDto
    implements Built<DisclosureRequestDto, DisclosureRequestDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'state')
  DisclosureRequestDtoStateEnum get state;
  // enum stateEnum {  PENDING,  };

  DisclosureRequestDto._();

  factory DisclosureRequestDto([void updates(DisclosureRequestDtoBuilder b)]) =
      _$DisclosureRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DisclosureRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DisclosureRequestDto> get serializer =>
      _$DisclosureRequestDtoSerializer();
}

class _$DisclosureRequestDtoSerializer
    implements PrimitiveSerializer<DisclosureRequestDto> {
  @override
  final Iterable<Type> types = const [
    DisclosureRequestDto,
    _$DisclosureRequestDto,
  ];

  @override
  final String wireName = r'DisclosureRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DisclosureRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(DisclosureRequestDtoStateEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DisclosureRequestDto object, {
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
    required DisclosureRequestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DisclosureRequestDtoStateEnum,
                    ),
                  )
                  as DisclosureRequestDtoStateEnum;
          result.state = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DisclosureRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DisclosureRequestDtoBuilder();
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

class DisclosureRequestDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const DisclosureRequestDtoStateEnum PENDING =
      _$disclosureRequestDtoStateEnum_PENDING;

  static Serializer<DisclosureRequestDtoStateEnum> get serializer =>
      _$disclosureRequestDtoStateEnumSerializer;

  const DisclosureRequestDtoStateEnum._(String name) : super(name);

  static BuiltSet<DisclosureRequestDtoStateEnum> get values =>
      _$disclosureRequestDtoStateEnumValues;
  static DisclosureRequestDtoStateEnum valueOf(String name) =>
      _$disclosureRequestDtoStateEnumValueOf(name);
}
