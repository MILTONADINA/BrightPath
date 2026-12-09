//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/identity_contact_change_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_contact_change_current_dto.g.dart';

/// IdentityContactChangeCurrentDto
///
/// Properties:
/// * [item] - The caller's one open change, or null
@BuiltValue()
abstract class IdentityContactChangeCurrentDto
    implements
        Built<
          IdentityContactChangeCurrentDto,
          IdentityContactChangeCurrentDtoBuilder
        > {
  /// The caller's one open change, or null
  @BuiltValueField(wireName: r'item')
  IdentityContactChangeViewDto? get item;

  IdentityContactChangeCurrentDto._();

  factory IdentityContactChangeCurrentDto([
    void updates(IdentityContactChangeCurrentDtoBuilder b),
  ]) = _$IdentityContactChangeCurrentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityContactChangeCurrentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityContactChangeCurrentDto> get serializer =>
      _$IdentityContactChangeCurrentDtoSerializer();
}

class _$IdentityContactChangeCurrentDtoSerializer
    implements PrimitiveSerializer<IdentityContactChangeCurrentDto> {
  @override
  final Iterable<Type> types = const [
    IdentityContactChangeCurrentDto,
    _$IdentityContactChangeCurrentDto,
  ];

  @override
  final String wireName = r'IdentityContactChangeCurrentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityContactChangeCurrentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'item';
    yield object.item == null
        ? null
        : serializers.serialize(
            object.item,
            specifiedType: const FullType.nullable(
              IdentityContactChangeViewDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    IdentityContactChangeCurrentDto object, {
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
    required IdentityContactChangeCurrentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'item':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      IdentityContactChangeViewDto,
                    ),
                  )
                  as IdentityContactChangeViewDto?;
          if (valueDes == null) continue;
          result.item.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IdentityContactChangeCurrentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityContactChangeCurrentDtoBuilder();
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
