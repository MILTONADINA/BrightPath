//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/typed_offline_envelope_summary_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'typed_offline_pack_response_dto.g.dart';

/// TypedOfflinePackResponseDto
///
/// Properties:
/// * [envelope]
/// * [data]
/// * [deletes]
/// * [lastSync] - Withheld on a partial pack
/// * [partial]
/// * [failedTables]
@BuiltValue()
abstract class TypedOfflinePackResponseDto
    implements
        Built<TypedOfflinePackResponseDto, TypedOfflinePackResponseDtoBuilder> {
  @BuiltValueField(wireName: r'envelope')
  TypedOfflineEnvelopeSummaryDto get envelope;

  @BuiltValueField(wireName: r'data')
  BuiltMap<String, BuiltList<JsonObject>> get data;

  @BuiltValueField(wireName: r'deletes')
  BuiltMap<String, BuiltList<String>>? get deletes;

  /// Withheld on a partial pack
  @BuiltValueField(wireName: r'lastSync')
  String? get lastSync;

  @BuiltValueField(wireName: r'partial')
  bool? get partial;

  @BuiltValueField(wireName: r'failedTables')
  BuiltList<String>? get failedTables;

  TypedOfflinePackResponseDto._();

  factory TypedOfflinePackResponseDto([
    void updates(TypedOfflinePackResponseDtoBuilder b),
  ]) = _$TypedOfflinePackResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TypedOfflinePackResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TypedOfflinePackResponseDto> get serializer =>
      _$TypedOfflinePackResponseDtoSerializer();
}

class _$TypedOfflinePackResponseDtoSerializer
    implements PrimitiveSerializer<TypedOfflinePackResponseDto> {
  @override
  final Iterable<Type> types = const [
    TypedOfflinePackResponseDto,
    _$TypedOfflinePackResponseDto,
  ];

  @override
  final String wireName = r'TypedOfflinePackResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TypedOfflinePackResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'envelope';
    yield serializers.serialize(
      object.envelope,
      specifiedType: const FullType(TypedOfflineEnvelopeSummaryDto),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType(BuiltList, [FullType(JsonObject)]),
      ]),
    );
    if (object.deletes != null) {
      yield r'deletes';
      yield serializers.serialize(
        object.deletes,
        specifiedType: const FullType(BuiltMap, [
          FullType(String),
          FullType(BuiltList, [FullType(String)]),
        ]),
      );
    }
    if (object.lastSync != null) {
      yield r'lastSync';
      yield serializers.serialize(
        object.lastSync,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.partial != null) {
      yield r'partial';
      yield serializers.serialize(
        object.partial,
        specifiedType: const FullType(bool),
      );
    }
    if (object.failedTables != null) {
      yield r'failedTables';
      yield serializers.serialize(
        object.failedTables,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TypedOfflinePackResponseDto object, {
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
    required TypedOfflinePackResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'envelope':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TypedOfflineEnvelopeSummaryDto,
                    ),
                  )
                  as TypedOfflineEnvelopeSummaryDto;
          result.envelope.replace(valueDes);
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType(BuiltList, [FullType(JsonObject)]),
                    ]),
                  )
                  as BuiltMap<String, BuiltList<JsonObject>>;
          result.data.replace(valueDes);
          break;
        case r'deletes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType(BuiltList, [FullType(String)]),
                    ]),
                  )
                  as BuiltMap<String, BuiltList<String>>;
          result.deletes.replace(valueDes);
          break;
        case r'lastSync':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.lastSync = valueDes;
          break;
        case r'partial':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.partial = valueDes;
          break;
        case r'failedTables':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.failedTables.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TypedOfflinePackResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TypedOfflinePackResponseDtoBuilder();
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
