//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/identity_payer_item_refusal_dto.dart';
import 'package:brightpath_api/src/model/identity_payer_obligation_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_payer_obligation_page_dto.g.dart';

/// IdentityPayerObligationPageDto
///
/// Properties:
/// * [items]
/// * [refusals] - Delegated items that cannot be presented, each with a closed reason
/// * [nextCursor]
/// * [complete] - True when no further page exists
@BuiltValue()
abstract class IdentityPayerObligationPageDto
    implements
        Built<
          IdentityPayerObligationPageDto,
          IdentityPayerObligationPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<IdentityPayerObligationItemDto> get items;

  /// Delegated items that cannot be presented, each with a closed reason
  @BuiltValueField(wireName: r'refusals')
  BuiltList<IdentityPayerItemRefusalDto> get refusals;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  /// True when no further page exists
  @BuiltValueField(wireName: r'complete')
  bool get complete;

  IdentityPayerObligationPageDto._();

  factory IdentityPayerObligationPageDto([
    void updates(IdentityPayerObligationPageDtoBuilder b),
  ]) = _$IdentityPayerObligationPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityPayerObligationPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityPayerObligationPageDto> get serializer =>
      _$IdentityPayerObligationPageDtoSerializer();
}

class _$IdentityPayerObligationPageDtoSerializer
    implements PrimitiveSerializer<IdentityPayerObligationPageDto> {
  @override
  final Iterable<Type> types = const [
    IdentityPayerObligationPageDto,
    _$IdentityPayerObligationPageDto,
  ];

  @override
  final String wireName = r'IdentityPayerObligationPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityPayerObligationPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(IdentityPayerObligationItemDto),
      ]),
    );
    yield r'refusals';
    yield serializers.serialize(
      object.refusals,
      specifiedType: const FullType(BuiltList, [
        FullType(IdentityPayerItemRefusalDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'complete';
    yield serializers.serialize(
      object.complete,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IdentityPayerObligationPageDto object, {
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
    required IdentityPayerObligationPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(IdentityPayerObligationItemDto),
                    ]),
                  )
                  as BuiltList<IdentityPayerObligationItemDto>;
          result.items.replace(valueDes);
          break;
        case r'refusals':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(IdentityPayerItemRefusalDto),
                    ]),
                  )
                  as BuiltList<IdentityPayerItemRefusalDto>;
          result.refusals.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'complete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.complete = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IdentityPayerObligationPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityPayerObligationPageDtoBuilder();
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
