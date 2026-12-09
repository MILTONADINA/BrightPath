//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/auth_ceremonies_record_move_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'auth_ceremonies_split_identity_dto.g.dart';

/// AuthCeremoniesSplitIdentityDto
///
/// Properties:
/// * [evidenceRefs]
/// * [moves]
/// * [intentId]
@BuiltValue()
abstract class AuthCeremoniesSplitIdentityDto
    implements
        Built<
          AuthCeremoniesSplitIdentityDto,
          AuthCeremoniesSplitIdentityDtoBuilder
        > {
  @BuiltValueField(wireName: r'evidence_refs')
  BuiltList<String> get evidenceRefs;

  @BuiltValueField(wireName: r'moves')
  BuiltList<AuthCeremoniesRecordMoveDto> get moves;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  AuthCeremoniesSplitIdentityDto._();

  factory AuthCeremoniesSplitIdentityDto([
    void updates(AuthCeremoniesSplitIdentityDtoBuilder b),
  ]) = _$AuthCeremoniesSplitIdentityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AuthCeremoniesSplitIdentityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuthCeremoniesSplitIdentityDto> get serializer =>
      _$AuthCeremoniesSplitIdentityDtoSerializer();
}

class _$AuthCeremoniesSplitIdentityDtoSerializer
    implements PrimitiveSerializer<AuthCeremoniesSplitIdentityDto> {
  @override
  final Iterable<Type> types = const [
    AuthCeremoniesSplitIdentityDto,
    _$AuthCeremoniesSplitIdentityDto,
  ];

  @override
  final String wireName = r'AuthCeremoniesSplitIdentityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuthCeremoniesSplitIdentityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'evidence_refs';
    yield serializers.serialize(
      object.evidenceRefs,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'moves';
    yield serializers.serialize(
      object.moves,
      specifiedType: const FullType(BuiltList, [
        FullType(AuthCeremoniesRecordMoveDto),
      ]),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AuthCeremoniesSplitIdentityDto object, {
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
    required AuthCeremoniesSplitIdentityDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'evidence_refs':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.evidenceRefs.replace(valueDes);
          break;
        case r'moves':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AuthCeremoniesRecordMoveDto),
                    ]),
                  )
                  as BuiltList<AuthCeremoniesRecordMoveDto>;
          result.moves.replace(valueDes);
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AuthCeremoniesSplitIdentityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AuthCeremoniesSplitIdentityDtoBuilder();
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
