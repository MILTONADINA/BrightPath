//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/id_keyset_page_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/participation_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'participation_row_page.g.dart';

/// ParticipationRowPage
///
/// Properties:
/// * [data] - Rows ordered by id ascending
/// * [meta]
@BuiltValue()
abstract class ParticipationRowPage
    implements Built<ParticipationRowPage, ParticipationRowPageBuilder> {
  /// Rows ordered by id ascending
  @BuiltValueField(wireName: r'data')
  BuiltList<ParticipationRowDto> get data;

  @BuiltValueField(wireName: r'meta')
  IdKeysetPageMetaDto get meta;

  ParticipationRowPage._();

  factory ParticipationRowPage([void updates(ParticipationRowPageBuilder b)]) =
      _$ParticipationRowPage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ParticipationRowPageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ParticipationRowPage> get serializer =>
      _$ParticipationRowPageSerializer();
}

class _$ParticipationRowPageSerializer
    implements PrimitiveSerializer<ParticipationRowPage> {
  @override
  final Iterable<Type> types = const [
    ParticipationRowPage,
    _$ParticipationRowPage,
  ];

  @override
  final String wireName = r'ParticipationRowPage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ParticipationRowPage object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(ParticipationRowDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(IdKeysetPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ParticipationRowPage object, {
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
    required ParticipationRowPageBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(ParticipationRowDto),
            ]),
          ) as BuiltList<ParticipationRowDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(IdKeysetPageMetaDto),
          ) as IdKeysetPageMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ParticipationRowPage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ParticipationRowPageBuilder();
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
