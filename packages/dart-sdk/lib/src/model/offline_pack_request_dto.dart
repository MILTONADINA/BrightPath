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
/// * [since] - ISO date string to get records modified since this timestamp
@BuiltValue()
abstract class OfflinePackRequestDto
    implements Built<OfflinePackRequestDto, OfflinePackRequestDtoBuilder> {
  /// List of table names to include in the offline pack
  @BuiltValueField(wireName: r'tables')
  BuiltList<String> get tables;

  /// ISO date string to get records modified since this timestamp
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
