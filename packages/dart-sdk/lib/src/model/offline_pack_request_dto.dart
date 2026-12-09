//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'offline_pack_request_dto.g.dart';

/// OfflinePackRequestDto
///
/// Properties:
/// * [tables] - List of table names to include in the offline pack
/// * [schoolId] - The ONE school leaf this pack is for (ADR-006). The server checks the actor current authority for it; a multi-school actor pulls one pack per school, and a cursor is bound to this school.
/// * [cursor] - Signed pull cursor from the previous pack (FR-016). Omit for a full pull.
/// * [since] - Refused (SYNC.CURSOR.RESYNC_REQUIRED). Raw timestamps are not accepted; use cursor.
@BuiltValue()
abstract class OfflinePackRequestDto
    implements Built<OfflinePackRequestDto, OfflinePackRequestDtoBuilder> {
  /// List of table names to include in the offline pack
  @BuiltValueField(wireName: r'tables')
  BuiltList<String> get tables;

  /// The ONE school leaf this pack is for (ADR-006). The server checks the actor current authority for it; a multi-school actor pulls one pack per school, and a cursor is bound to this school.
  @BuiltValueField(wireName: r'school_id')
  String get schoolId;

  /// Signed pull cursor from the previous pack (FR-016). Omit for a full pull.
  @BuiltValueField(wireName: r'cursor')
  String? get cursor;

  /// Refused (SYNC.CURSOR.RESYNC_REQUIRED). Raw timestamps are not accepted; use cursor.
  @Deprecated('since has been deprecated')
  @BuiltValueField(wireName: r'since')
  String? get since;

  OfflinePackRequestDto._();

  factory OfflinePackRequestDto([
    void updates(OfflinePackRequestDtoBuilder b),
  ]) = _$OfflinePackRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OfflinePackRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OfflinePackRequestDto> get serializer =>
      _$OfflinePackRequestDtoSerializer();
}

class _$OfflinePackRequestDtoSerializer
    implements PrimitiveSerializer<OfflinePackRequestDto> {
  @override
  final Iterable<Type> types = const [
    OfflinePackRequestDto,
    _$OfflinePackRequestDto,
  ];

  @override
  final String wireName = r'OfflinePackRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OfflinePackRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'tables';
    yield serializers.serialize(
      object.tables,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'school_id';
    yield serializers.serialize(
      object.schoolId,
      specifiedType: const FullType(String),
    );
    if (object.cursor != null) {
      yield r'cursor';
      yield serializers.serialize(
        object.cursor,
        specifiedType: const FullType(String),
      );
    }
    if (object.since != null) {
      yield r'since';
      yield serializers.serialize(
        object.since,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    OfflinePackRequestDto object, {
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
    required OfflinePackRequestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tables':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.tables.replace(valueDes);
          break;
        case r'school_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schoolId = valueDes;
          break;
        case r'cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cursor = valueDes;
          break;
        case r'since':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.since = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OfflinePackRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OfflinePackRequestDtoBuilder();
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
