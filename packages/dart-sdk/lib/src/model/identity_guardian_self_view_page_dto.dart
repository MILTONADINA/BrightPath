//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/identity_guardian_self_view_learner_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_guardian_self_view_page_dto.g.dart';

/// IdentityGuardianSelfViewPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [complete] - True when no further page exists
@BuiltValue()
abstract class IdentityGuardianSelfViewPageDto
    implements
        Built<
          IdentityGuardianSelfViewPageDto,
          IdentityGuardianSelfViewPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<IdentityGuardianSelfViewLearnerDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  /// True when no further page exists
  @BuiltValueField(wireName: r'complete')
  bool get complete;

  IdentityGuardianSelfViewPageDto._();

  factory IdentityGuardianSelfViewPageDto([
    void updates(IdentityGuardianSelfViewPageDtoBuilder b),
  ]) = _$IdentityGuardianSelfViewPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityGuardianSelfViewPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityGuardianSelfViewPageDto> get serializer =>
      _$IdentityGuardianSelfViewPageDtoSerializer();
}

class _$IdentityGuardianSelfViewPageDtoSerializer
    implements PrimitiveSerializer<IdentityGuardianSelfViewPageDto> {
  @override
  final Iterable<Type> types = const [
    IdentityGuardianSelfViewPageDto,
    _$IdentityGuardianSelfViewPageDto,
  ];

  @override
  final String wireName = r'IdentityGuardianSelfViewPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityGuardianSelfViewPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(IdentityGuardianSelfViewLearnerDto),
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
    IdentityGuardianSelfViewPageDto object, {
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
    required IdentityGuardianSelfViewPageDtoBuilder result,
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
                      FullType(IdentityGuardianSelfViewLearnerDto),
                    ]),
                  )
                  as BuiltList<IdentityGuardianSelfViewLearnerDto>;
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
  IdentityGuardianSelfViewPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityGuardianSelfViewPageDtoBuilder();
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
