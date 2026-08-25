//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'backup_metadata_dto.g.dart';

/// BackupMetadataDto
///
/// Properties:
/// * [version] - Backup format version
/// * [tableCount] - Number of tables included
/// * [totalRecords] - Total records across all tables
/// * [complete] - Whether the export captured all rows
@BuiltValue()
abstract class BackupMetadataDto
    implements Built<BackupMetadataDto, BackupMetadataDtoBuilder> {
  /// Backup format version
  @BuiltValueField(wireName: r'version')
  String get version;

  /// Number of tables included
  @BuiltValueField(wireName: r'tableCount')
  num get tableCount;

  /// Total records across all tables
  @BuiltValueField(wireName: r'totalRecords')
  num get totalRecords;

  /// Whether the export captured all rows
  @BuiltValueField(wireName: r'complete')
  bool? get complete;

  BackupMetadataDto._();

  factory BackupMetadataDto([void updates(BackupMetadataDtoBuilder b)]) =
      _$BackupMetadataDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BackupMetadataDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BackupMetadataDto> get serializer =>
      _$BackupMetadataDtoSerializer();
}

class _$BackupMetadataDtoSerializer
    implements PrimitiveSerializer<BackupMetadataDto> {
  @override
  final Iterable<Type> types = const [BackupMetadataDto, _$BackupMetadataDto];

  @override
  final String wireName = r'BackupMetadataDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BackupMetadataDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(String),
    );
    yield r'tableCount';
    yield serializers.serialize(
      object.tableCount,
      specifiedType: const FullType(num),
    );
    yield r'totalRecords';
    yield serializers.serialize(
      object.totalRecords,
      specifiedType: const FullType(num),
    );
    if (object.complete != null) {
      yield r'complete';
      yield serializers.serialize(
        object.complete,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    BackupMetadataDto object, {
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
    required BackupMetadataDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.version = valueDes;
          break;
        case r'tableCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.tableCount = valueDes;
          break;
        case r'totalRecords':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalRecords = valueDes;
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
  BackupMetadataDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BackupMetadataDtoBuilder();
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
