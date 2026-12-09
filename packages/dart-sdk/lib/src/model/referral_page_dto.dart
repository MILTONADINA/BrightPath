//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/referral_status_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'referral_page_dto.g.dart';

/// ReferralPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class ReferralPageDto
    implements Built<ReferralPageDto, ReferralPageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<ReferralStatusDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  ReferralPageDto._();

  factory ReferralPageDto([void updates(ReferralPageDtoBuilder b)]) =
      _$ReferralPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReferralPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReferralPageDto> get serializer =>
      _$ReferralPageDtoSerializer();
}

class _$ReferralPageDtoSerializer
    implements PrimitiveSerializer<ReferralPageDto> {
  @override
  final Iterable<Type> types = const [ReferralPageDto, _$ReferralPageDto];

  @override
  final String wireName = r'ReferralPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReferralPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(ReferralStatusDto)]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReferralPageDto object, {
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
    required ReferralPageDtoBuilder result,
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
                      FullType(ReferralStatusDto),
                    ]),
                  )
                  as BuiltList<ReferralStatusDto>;
          result.items.replace(valueDes);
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReferralPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReferralPageDtoBuilder();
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
