//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/provider_data_exchange_export_snapshot_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_data_exchange_export_snapshot_page_dto.g.dart';

/// ProviderDataExchangeExportSnapshotPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class ProviderDataExchangeExportSnapshotPageDto
    implements
        Built<
          ProviderDataExchangeExportSnapshotPageDto,
          ProviderDataExchangeExportSnapshotPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<ProviderDataExchangeExportSnapshotViewDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  ProviderDataExchangeExportSnapshotPageDto._();

  factory ProviderDataExchangeExportSnapshotPageDto([
    void updates(ProviderDataExchangeExportSnapshotPageDtoBuilder b),
  ]) = _$ProviderDataExchangeExportSnapshotPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderDataExchangeExportSnapshotPageDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderDataExchangeExportSnapshotPageDto> get serializer =>
      _$ProviderDataExchangeExportSnapshotPageDtoSerializer();
}

class _$ProviderDataExchangeExportSnapshotPageDtoSerializer
    implements PrimitiveSerializer<ProviderDataExchangeExportSnapshotPageDto> {
  @override
  final Iterable<Type> types = const [
    ProviderDataExchangeExportSnapshotPageDto,
    _$ProviderDataExchangeExportSnapshotPageDto,
  ];

  @override
  final String wireName = r'ProviderDataExchangeExportSnapshotPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderDataExchangeExportSnapshotPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(ProviderDataExchangeExportSnapshotViewDto),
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
    ProviderDataExchangeExportSnapshotPageDto object, {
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
    required ProviderDataExchangeExportSnapshotPageDtoBuilder result,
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
                      FullType(ProviderDataExchangeExportSnapshotViewDto),
                    ]),
                  )
                  as BuiltList<ProviderDataExchangeExportSnapshotViewDto>;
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
  ProviderDataExchangeExportSnapshotPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderDataExchangeExportSnapshotPageDtoBuilder();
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
