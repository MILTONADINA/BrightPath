//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tvet_placement_supervisor_placement_dto.dart';
import 'package:brightpath_api/src/model/tvet_placement_supervisor_entry_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_placement_supervisor_view_dto.g.dart';

/// TvetPlacementSupervisorViewDto
///
/// Properties:
/// * [placement]
/// * [entries]
/// * [page]
/// * [limit]
/// * [hasMore]
@BuiltValue()
abstract class TvetPlacementSupervisorViewDto
    implements
        Built<
          TvetPlacementSupervisorViewDto,
          TvetPlacementSupervisorViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'placement')
  TvetPlacementSupervisorPlacementDto get placement;

  @BuiltValueField(wireName: r'entries')
  BuiltList<TvetPlacementSupervisorEntryDto> get entries;

  @BuiltValueField(wireName: r'page')
  num get page;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  TvetPlacementSupervisorViewDto._();

  factory TvetPlacementSupervisorViewDto([
    void updates(TvetPlacementSupervisorViewDtoBuilder b),
  ]) = _$TvetPlacementSupervisorViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetPlacementSupervisorViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetPlacementSupervisorViewDto> get serializer =>
      _$TvetPlacementSupervisorViewDtoSerializer();
}

class _$TvetPlacementSupervisorViewDtoSerializer
    implements PrimitiveSerializer<TvetPlacementSupervisorViewDto> {
  @override
  final Iterable<Type> types = const [
    TvetPlacementSupervisorViewDto,
    _$TvetPlacementSupervisorViewDto,
  ];

  @override
  final String wireName = r'TvetPlacementSupervisorViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetPlacementSupervisorViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'placement';
    yield serializers.serialize(
      object.placement,
      specifiedType: const FullType(TvetPlacementSupervisorPlacementDto),
    );
    yield r'entries';
    yield serializers.serialize(
      object.entries,
      specifiedType: const FullType(BuiltList, [
        FullType(TvetPlacementSupervisorEntryDto),
      ]),
    );
    yield r'page';
    yield serializers.serialize(
      object.page,
      specifiedType: const FullType(num),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(num),
    );
    yield r'has_more';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetPlacementSupervisorViewDto object, {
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
    required TvetPlacementSupervisorViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'placement':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TvetPlacementSupervisorPlacementDto,
                    ),
                  )
                  as TvetPlacementSupervisorPlacementDto;
          result.placement.replace(valueDes);
          break;
        case r'entries':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TvetPlacementSupervisorEntryDto),
                    ]),
                  )
                  as BuiltList<TvetPlacementSupervisorEntryDto>;
          result.entries.replace(valueDes);
          break;
        case r'page':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.page = valueDes;
          break;
        case r'limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.limit = valueDes;
          break;
        case r'has_more':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.hasMore = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetPlacementSupervisorViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetPlacementSupervisorViewDtoBuilder();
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
