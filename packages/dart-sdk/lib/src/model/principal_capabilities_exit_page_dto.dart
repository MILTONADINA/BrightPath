//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/principal_capabilities_exit_checklist_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'principal_capabilities_exit_page_dto.g.dart';

/// PrincipalCapabilitiesExitPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor] - Pass as cursor for the next page; null at the end
@BuiltValue()
abstract class PrincipalCapabilitiesExitPageDto
    implements
        Built<
          PrincipalCapabilitiesExitPageDto,
          PrincipalCapabilitiesExitPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<PrincipalCapabilitiesExitChecklistDto> get items;

  /// Pass as cursor for the next page; null at the end
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  PrincipalCapabilitiesExitPageDto._();

  factory PrincipalCapabilitiesExitPageDto([
    void updates(PrincipalCapabilitiesExitPageDtoBuilder b),
  ]) = _$PrincipalCapabilitiesExitPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrincipalCapabilitiesExitPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrincipalCapabilitiesExitPageDto> get serializer =>
      _$PrincipalCapabilitiesExitPageDtoSerializer();
}

class _$PrincipalCapabilitiesExitPageDtoSerializer
    implements PrimitiveSerializer<PrincipalCapabilitiesExitPageDto> {
  @override
  final Iterable<Type> types = const [
    PrincipalCapabilitiesExitPageDto,
    _$PrincipalCapabilitiesExitPageDto,
  ];

  @override
  final String wireName = r'PrincipalCapabilitiesExitPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrincipalCapabilitiesExitPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(PrincipalCapabilitiesExitChecklistDto),
      ]),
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
    PrincipalCapabilitiesExitPageDto object, {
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
    required PrincipalCapabilitiesExitPageDtoBuilder result,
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
                      FullType(PrincipalCapabilitiesExitChecklistDto),
                    ]),
                  )
                  as BuiltList<PrincipalCapabilitiesExitChecklistDto>;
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
  PrincipalCapabilitiesExitPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrincipalCapabilitiesExitPageDtoBuilder();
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
